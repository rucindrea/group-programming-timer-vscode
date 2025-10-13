import * as vscode from 'vscode';
import { GroupTimerPanel } from './groupTimerPanel';

export interface TimerState {
    isRunning: boolean;
    startTime: number;
    pausedTime: number;
    totalElapsed: number;
    duration: number; // Total duration in milliseconds
    timeLeft: number; // Time remaining in milliseconds
}

export interface Member {
    name: string;
    role: 'Driver' | 'Navigator' | 'Regular';
}

export class GroupTimer {
    private statusBarItem: vscode.StatusBarItem;
    private timer: any | undefined;
    public state: TimerState; // Make public so panel can access it
    public members: Member[] = []; // Manual member list with roles
    private context: vscode.ExtensionContext;

    constructor(context: vscode.ExtensionContext) {
        this.context = context;
        this.statusBarItem = vscode.window.createStatusBarItem(
            vscode.StatusBarAlignment.Left,
            100
        );
        this.statusBarItem.command = 'groupProgrammingTimer.openPanel';
        this.statusBarItem.tooltip = 'Click to open Group Programming Timer';
        
        const config = vscode.workspace.getConfiguration('groupProgrammingTimer');
        const defaultDuration = config.get<number>('defaultDuration', 5) * 60 * 1000; // Convert to milliseconds
        
        this.state = {
            isRunning: false,
            startTime: 0,
            pausedTime: 0,
            totalElapsed: 0,
            duration: defaultDuration,
            timeLeft: defaultDuration
        };

        this.updateDisplay();
        this.showStatusBar();
    }

    addMember() {
        vscode.window.showInputBox({
            prompt: 'Enter member name',
            placeHolder: 'Name'
        }).then(name => {
            if (name && name.trim()) {
                // Determine role based on current members
                let role: 'Driver' | 'Navigator' | 'Regular';
                if (this.members.length === 0) {
                    role = 'Driver';
                } else if (this.members.length === 1) {
                    role = 'Navigator';
                } else {
                    role = 'Regular';
                }
                
                const newMember: Member = {
                    name: name.trim(),
                    role: role
                };
                
                this.members.push(newMember);
                this.updatePanelTimer();
                vscode.window.showInformationMessage(`Added ${name.trim()} as ${role} to Group programming timer`);
            }
        });
    }

    removeMember() {
        if (this.members.length === 0) {
            vscode.window.showInformationMessage('No members to remove');
            return;
        }

        const items = this.members.map(member => ({ 
            label: `${member.name} (${member.role})`, 
            description: 'Click to remove',
            member: member 
        }));
        
        vscode.window.showQuickPick(items, {
            placeHolder: 'Select member to remove'
        }).then(selected => {
            if (selected) {
                const index = this.members.indexOf(selected.member);
                if (index > -1) {
                    const removedMember = this.members[index];
                    this.members.splice(index, 1);
                    
                    // Reassign roles if Driver or Navigator was removed
                    this.reassignRoles();
                    
                    this.updatePanelTimer();
                    vscode.window.showInformationMessage(`Removed ${removedMember.name} from Group programming timer`);
                }
            }
        });
    }

    clearMembers() {
        this.members = [];
        this.updatePanelTimer();
        vscode.window.showInformationMessage('Cleared all members');
    }

    private reassignRoles() {
        // Always ensure there's one Driver and one Navigator if we have enough members
        if (this.members.length === 0) return;
        
        let hasDriver = this.members.some(m => m.role === 'Driver');
        let hasNavigator = this.members.some(m => m.role === 'Navigator');
        
        if (!hasDriver) {
            // Assign first member as Driver
            this.members[0].role = 'Driver';
            hasDriver = true;
        }
        
        if (!hasNavigator && this.members.length > 1) {
            // Find the first non-Driver member and make them Navigator
            for (let i = 0; i < this.members.length; i++) {
                if (this.members[i].role !== 'Driver') {
                    this.members[i].role = 'Navigator';
                    break;
                }
            }
        }
        
        // Set remaining members as Regular
        for (let member of this.members) {
            if (member.role !== 'Driver' && member.role !== 'Navigator') {
                member.role = 'Regular';
            }
        }
    }

    toggleRotateDriver() {
        const config = vscode.workspace.getConfiguration('groupProgrammingTimer');
        const currentValue = config.get<boolean>('rotateDriver', true);
        const newValue = !currentValue;
        
        config.update('rotateDriver', newValue, vscode.ConfigurationTarget.Global).then(() => {
            vscode.window.showInformationMessage(`Rotate Driver: ${newValue ? 'ON' : 'OFF'}`);
            if (GroupTimerPanel.currentPanel) {
                GroupTimerPanel.currentPanel.updateSettings();
            }
        });
    }

    toggleStartTimerOnRotate() {
        const config = vscode.workspace.getConfiguration('groupProgrammingTimer');
        const currentValue = config.get<boolean>('startTimerOnRotate', false);
        const newValue = !currentValue;
        
        config.update('startTimerOnRotate', newValue, vscode.ConfigurationTarget.Global).then(() => {
            vscode.window.showInformationMessage(`Start Timer on Rotate: ${newValue ? 'ON' : 'OFF'}`);
            if (GroupTimerPanel.currentPanel) {
                GroupTimerPanel.currentPanel.updateSettings();
            }
        });
    }

    rotateRoles() {
        if (this.members.length < 2) {
            vscode.window.showInformationMessage('Need at least 2 members to rotate roles');
            return;
        }

        const config = vscode.workspace.getConfiguration('groupProgrammingTimer');
        const rotateDriver = config.get<boolean>('rotateDriver', true);
        const startTimerOnRotate = config.get<boolean>('startTimerOnRotate', false);

        // Find current driver and navigator indices
        const driverIndex = this.members.findIndex(m => m.role === 'Driver');
        const navigatorIndex = this.members.findIndex(m => m.role === 'Navigator');

        if (driverIndex === -1 || navigatorIndex === -1) {
            vscode.window.showWarningMessage('Cannot rotate: Missing Driver or Navigator');
            return;
        }

        if (rotateDriver) {
            // Full rotation including Driver
            this.members.forEach(member => member.role = 'Regular');

            if (this.members.length === 2) {
                // With only 2 members, just swap Driver and Navigator
                this.members[driverIndex].role = 'Navigator';
                this.members[navigatorIndex].role = 'Driver';
            } else {
                // With 3+ members, rotate in order:
                // Current Navigator becomes new Driver
                // Next person in line (after current Navigator) becomes new Navigator
                this.members[navigatorIndex].role = 'Driver';
                
                // Find next person after navigator (wrapping around to start if needed)
                const nextNavigatorIndex = (navigatorIndex + 1) % this.members.length;
                this.members[nextNavigatorIndex].role = 'Navigator';
            }
        } else {
            // Only rotate Navigator, keep Driver the same
            if (this.members.length === 2) {
                // With only 2 members, no rotation possible if Driver stays
                vscode.window.showInformationMessage('Cannot rotate Navigator with only 2 members when Driver rotation is disabled');
                return;
            }

            // Find the next Regular member to become Navigator
            const regularMembers = this.members.filter(m => m.role === 'Regular');
            if (regularMembers.length === 0) {
                vscode.window.showInformationMessage('No Regular members available to become Navigator');
                return;
            }

            // Current Navigator becomes Regular
            this.members[navigatorIndex].role = 'Regular';
            
            // Find next Regular member in the list after current Navigator
            let nextNavigatorIndex = -1;
            for (let i = (navigatorIndex + 1) % this.members.length; i !== navigatorIndex; i = (i + 1) % this.members.length) {
                if (this.members[i].role === 'Regular') {
                    nextNavigatorIndex = i;
                    break;
                }
            }
            
            if (nextNavigatorIndex !== -1) {
                this.members[nextNavigatorIndex].role = 'Navigator';
            }
        }

        this.updatePanelTimer();
        
        // Start timer if setting is enabled
        if (startTimerOnRotate) {
            this.reset(); // Reset timer first
            this.start(); // Then start it
            vscode.window.showInformationMessage('Roles rotated and timer started!');
        } else {
            vscode.window.showInformationMessage('Roles rotated successfully');
        }
    }

    openPanel() {
        GroupTimerPanel.createOrShow(this.context.extensionUri, this);
        this.updatePanelTimer();
        if (GroupTimerPanel.currentPanel) {
            GroupTimerPanel.currentPanel.updateSettings();
        }
    }

    private updatePanelTimer() {
        if (GroupTimerPanel.currentPanel) {
            // Show all members in the panel with their roles
            const displayMembers = this.members
                .map(member => `${member.name} (${member.role})`);
                
            GroupTimerPanel.currentPanel.updateTimer(
                Math.floor(this.state.timeLeft / 1000),
                this.state.isRunning,
                displayMembers
            );
        }
    }

    setDuration(minutes: number) {
        if (this.state.isRunning) {
            vscode.window.showWarningMessage('Stop the timer before changing duration');
            return;
        }
        
        this.state.duration = minutes * 60 * 1000;
        this.state.timeLeft = this.state.duration;
        this.state.totalElapsed = 0;
        this.state.pausedTime = 0;
        
        this.updateDisplay();
        this.updatePanelTimer();
        
        vscode.window.showInformationMessage(`Group Programming Timer duration set to ${minutes} minutes`);
    }

    start() {
        if (this.state.isRunning) {
            return;
        }

        this.state.isRunning = true;
        this.state.startTime = Date.now();
        
        this.timer = setInterval(() => {
            this.updateTimer();
        }, 1000);

        this.updateDisplay();
        this.updatePanelTimer();
        vscode.window.showInformationMessage('Group Programming Timer started');
    }

    private updateTimer() {
        if (!this.state.isRunning) {
            return;
        }

        const elapsed = Date.now() - this.state.startTime + this.state.pausedTime;
        this.state.timeLeft = Math.max(0, this.state.duration - elapsed);
        
        this.updateDisplay();
        this.updatePanelTimer();
        
        // Check if timer expired
        if (this.state.timeLeft <= 0) {
            this.onTimerExpired();
        }
    }

    private onTimerExpired() {
        this.state.isRunning = false;
        if (this.timer) {
            clearInterval(this.timer);
            this.timer = undefined;
        }

        // Focus all members on the timer
        if (GroupTimerPanel.currentPanel) {
            GroupTimerPanel.currentPanel.focusPanel();
        } else {
            this.openPanel();
        }

        // Show notification
        vscode.window.showWarningMessage(
            'Time\'s up! Time to rotate roles!',
            'Reset Timer', 'Set New Time'
        ).then(selection => {
            if (selection === 'Reset Timer') {
                this.reset();
            } else if (selection === 'Set New Time') {
                this.openPanel();
            }
        });

        vscode.window.showErrorMessage('🔔 Group Programming Timer Expired! Time to rotate roles!');
    
    }

    stop() {
        if (!this.state.isRunning) {
            return;
        }

        this.state.isRunning = false;
        this.state.pausedTime = Date.now() - this.state.startTime + this.state.pausedTime;
        
        if (this.timer) {
            clearInterval(this.timer);
            this.timer = undefined;
        }

        this.updateDisplay();
        this.updatePanelTimer();
        vscode.window.showInformationMessage(`Group Programming Timer paused at ${this.formatTime(this.state.duration - this.state.timeLeft)}`);
    }

    reset() {
        const wasRunning = this.state.isRunning;
        
        if (this.timer) {
            clearInterval(this.timer);
            this.timer = undefined;
        }

        this.state.isRunning = false;
        this.state.startTime = 0;
        this.state.pausedTime = 0;
        this.state.totalElapsed = 0;
        this.state.timeLeft = this.state.duration;

        this.updateDisplay();
        this.updatePanelTimer();
        vscode.window.showInformationMessage('Group Programming Timer reset');
    }

    toggle() {
        if (this.state.isRunning) {
            this.stop();
        } else {
            this.start();
        }
    }

    private formatTime(milliseconds: number): string {
        const config = vscode.workspace.getConfiguration('groupProgrammingTimer');
        const format = config.get<string>('format', 'mm:ss');
        
        const totalSeconds = Math.floor(milliseconds / 1000);
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        const seconds = totalSeconds % 60;

        const pad = (n: number) => n.toString().padStart(2, '0');

        switch (format) {
            case 'mm:ss':
                return `${pad(minutes + hours * 60)}:${pad(seconds)}`;
            case 'H:mm:ss':
                return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${minutes}:${pad(seconds)}`;
            case 'HH:mm:ss':
            default:
                return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
        }
    }

    private updateDisplay() {
        const timeLeft = this.state.timeLeft;
        const formattedTime = this.formatTime(timeLeft);
        
        // Show pause icon when running, play icon when stopped
        const icon = this.state.isRunning ? '$(debug-pause)' : '$(play)';
        const expiredStatus = timeLeft <= 0 ? ' ⚠️' : '';
        
        // Find the navigator
        const navigator = this.members.find(member => member.role === 'Navigator');
        const navigatorText = navigator ? ` | Nav: ${navigator.name}` : '';
        
        this.statusBarItem.text = `${icon} ${formattedTime}${expiredStatus}${navigatorText}`;
        
        // Change color when expired
        if (timeLeft <= 0) {
            this.statusBarItem.backgroundColor = new vscode.ThemeColor('statusBarItem.errorBackground');
        } else {
            this.statusBarItem.backgroundColor = undefined;
        }
    }

    private showStatusBar() {
        const config = vscode.workspace.getConfiguration('groupProgrammingTimer');
        const showInStatusBar = config.get<boolean>('showInStatusBar', true);
        
        if (showInStatusBar) {
            this.statusBarItem.show();
        } else {
            this.statusBarItem.hide();
        }
    }

    dispose() {
        if (this.timer) {
            clearInterval(this.timer);
        }
        this.statusBarItem.dispose();
    }
}

export function activate(context: vscode.ExtensionContext) {
    console.log('🚀 Group Programming Timer extension is activating!');
    const timer = new GroupTimer(context);

    // Register commands
    const startCommand = vscode.commands.registerCommand('groupProgrammingTimer.start', () => {
        timer.start();
    });

    const stopCommand = vscode.commands.registerCommand('groupProgrammingTimer.stop', () => {
        timer.stop();
    });

    const resetCommand = vscode.commands.registerCommand('groupProgrammingTimer.reset', () => {
        timer.reset();
    });

    const toggleCommand = vscode.commands.registerCommand('groupProgrammingTimer.toggle', () => {
        timer.toggle();
    });

    const openPanelCommand = vscode.commands.registerCommand('groupProgrammingTimer.openPanel', () => {
        timer.openPanel();
    });

    const setTimeCommand = vscode.commands.registerCommand('groupProgrammingTimer.setTime', (minutes?: number) => {
        if (minutes) {
            timer.setDuration(minutes);
        } else {
            vscode.window.showInputBox({
                prompt: 'Enter timer duration in minutes (decimals allowed)',
                value: '5',
                validateInput: (value) => {
                    const num = parseFloat(value);
                    if (isNaN(num) || num <= 0 || num > 60) {
                        return 'Please enter a number between 0.1 and 60';
                    }
                    return null;
                }
            }).then(value => {
                if (value) {
                    timer.setDuration(parseFloat(value));
                }
            });
        }
    });

    // Listen for configuration changes
    const configurationChangeListener = vscode.workspace.onDidChangeConfiguration((e: vscode.ConfigurationChangeEvent) => {
        if (e.affectsConfiguration('groupProgrammingTimer')) {
            // Re-apply configuration settings
            timer.dispose();
            const newTimer = new GroupTimer(context);
        }
    });

    const addMemberCommand = vscode.commands.registerCommand('groupProgrammingTimer.addMember', () => {
        timer.addMember();
    });

    const removeMemberCommand = vscode.commands.registerCommand('groupProgrammingTimer.removeMember', () => {
        timer.removeMember();
    });

    const clearMembersCommand = vscode.commands.registerCommand('groupProgrammingTimer.clearMembers', () => {
        timer.clearMembers();
    });

    const rotateRolesCommand = vscode.commands.registerCommand('groupProgrammingTimer.rotateRoles', () => {
        timer.rotateRoles();
    });

    const toggleRotateDriverCommand = vscode.commands.registerCommand('groupProgrammingTimer.toggleRotateDriver', () => {
        timer.toggleRotateDriver();
    });

    const toggleStartTimerOnRotateCommand = vscode.commands.registerCommand('groupProgrammingTimer.toggleStartTimerOnRotate', () => {
        timer.toggleStartTimerOnRotate();
    });

    context.subscriptions.push(
        timer,
        startCommand,
        stopCommand,
        resetCommand,
        toggleCommand,
        openPanelCommand,
        setTimeCommand,
        addMemberCommand,
        removeMemberCommand,
        clearMembersCommand,
        rotateRolesCommand,
        toggleRotateDriverCommand,
        toggleStartTimerOnRotateCommand,
        configurationChangeListener
    );
}

export function deactivate() {
    GroupTimerPanel.kill();
}