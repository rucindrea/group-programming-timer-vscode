import * as vscode from 'vscode';

export class GroupTimerPanel {
    public static currentPanel: GroupTimerPanel | undefined;
    public static readonly viewType = 'groupTimer';

    private readonly _panel: vscode.WebviewPanel;
    private readonly _extensionUri: vscode.Uri;
    private _disposables: vscode.Disposable[] = [];
    private _timer: any; // Reference to the timer instance

    public static createOrShow(extensionUri: vscode.Uri, timer: any) {
        const column = vscode.window.activeTextEditor
            ? vscode.window.activeTextEditor.viewColumn
            : undefined;

        // If we already have a panel, show it.
        if (GroupTimerPanel.currentPanel) {
            GroupTimerPanel.currentPanel._panel.reveal(column);
            GroupTimerPanel.currentPanel._timer = timer; // Update timer reference
            return GroupTimerPanel.currentPanel;
        }

        // Otherwise, create a new panel.
        const panel = vscode.window.createWebviewPanel(
            GroupTimerPanel.viewType,
            'Group Programming Timer',
            column || vscode.ViewColumn.One,
            {
                enableScripts: true,
                localResourceRoots: [
                    vscode.Uri.joinPath(extensionUri, 'media'),
                    vscode.Uri.joinPath(extensionUri, 'out', 'compiled')
                ]
            }
        );

        GroupTimerPanel.currentPanel = new GroupTimerPanel(panel, extensionUri, timer);
        return GroupTimerPanel.currentPanel;
    }

    public static kill() {
        GroupTimerPanel.currentPanel?.dispose();
        GroupTimerPanel.currentPanel = undefined;
    }

    public static revive(panel: vscode.WebviewPanel, extensionUri: vscode.Uri, timer: any) {
        GroupTimerPanel.currentPanel = new GroupTimerPanel(panel, extensionUri, timer);
    }

    private constructor(panel: vscode.WebviewPanel, extensionUri: vscode.Uri, timer: any) {
        this._panel = panel;
        this._extensionUri = extensionUri;
        this._timer = timer;

        // Set the webview's initial html content
        this._update();

        // Listen for when the panel is disposed
        // This happens when the user closes the panel or when the panel is closed programmatically
        this._panel.onDidDispose(() => this.dispose(), null, this._disposables);

        // Handle messages from the webview
        this._panel.webview.onDidReceiveMessage(
            message => {
                console.log('Received message from webview:', message);
                switch (message.command) {
                    case 'ready':
                        console.log('Webview is ready, sending initial update');
                        // Format members with their roles, just like updatePanelTimer does
                        const displayMembers = this._timer.members
                            ? this._timer.members.map((member: any) => `${member.name} (${member.role})`)
                            : [];
                        this.updateTimer(
                            Math.floor(this._timer.state.timeLeft / 1000),
                            this._timer.state.isRunning,
                            displayMembers
                        );
                        this.updateSettings();
                        break;
                    case 'startTimer':
                        console.log('Starting timer...');
                        this._timer.start();
                        break;
                    case 'stopTimer':
                        console.log('Stopping timer...');
                        this._timer.stop();
                        break;
                    case 'resetTimer':
                        console.log('Resetting timer...');
                        this._timer.reset();
                        break;
                    case 'setTime':
                        console.log('Setting time to:', message.minutes);
                        this._timer.setDuration(message.minutes);
                        break;
                    case 'addMember':
                        console.log('Adding member...');
                        this._timer.addMember();
                        break;
                    case 'clearMembers':
                        console.log('Clearing all members...');
                        this._timer.clearMembers();
                        break;
                    case 'rotateRoles':
                        console.log('Rotating roles...');
                        this._timer.rotateRoles();
                        break;
                    case 'toggleRotateDriver':
                        console.log('Toggling rotate driver from UI...');
                        this._timer.toggleRotateDriver();
                        break;
                    case 'toggleStartTimerOnRotate':
                        console.log('Toggling start timer on rotate from UI...');
                        this._timer.toggleStartTimerOnRotate();
                        break;
                    case 'alert':
                        vscode.window.showErrorMessage(message.text);
                        break;
                }
            },
            null,
            this._disposables
        );
    }

    private handleSetTime(minutes: number) {
        // Direct call to timer instead of command
        this._timer.setDuration(minutes);
    }

    public updateTimer(timeLeft: number, isRunning: boolean, members: string[] = []) {
        this._panel.webview.postMessage({
            command: 'updateTimer',
            timeLeft: timeLeft,
            isRunning: isRunning,
            members: members
        });
    }

    public updateSettings() {
        const config = vscode.workspace.getConfiguration('groupProgrammingTimer');
        const rotateDriver = config.get<boolean>('rotateDriver', true);
        const startTimerOnRotate = config.get<boolean>('startTimerOnRotate', false);
        
        this._panel.webview.postMessage({
            command: 'updateSettings',
            rotateDriver: rotateDriver,
            startTimerOnRotate: startTimerOnRotate
        });
    }

    public focusPanel() {
        this._panel.reveal(vscode.ViewColumn.One, true);
    }

    public dispose() {
        GroupTimerPanel.currentPanel = undefined;

        // Clean up our resources
        this._panel.dispose();

        while (this._disposables.length) {
            const x = this._disposables.pop();
            if (x) {
                x.dispose();
            }
        }
    }

    private _update() {
        const webview = this._panel.webview;
        this._panel.webview.html = this._getHtmlForWebview(webview);
    }

    private _getHtmlForWebview(webview: vscode.Webview) {
        return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline';">
    <title>Group Programming Timer</title>
    <style>
        body {
            font-family: var(--vscode-font-family);
            color: var(--vscode-foreground);
            background-color: var(--vscode-editor-background);
            padding: 20px;
            margin: 0;
        }
        
        .container {
            max-width: 400px;
            margin: 0 auto;
        }
        
        .timer-display {
            text-align: center;
            margin-bottom: 30px;
        }
        
        .timer-time {
            font-size: 48px;
            font-weight: bold;
            margin-bottom: 10px;
            color: var(--vscode-charts-blue);
        }
        
        .timer-time.expired {
            color: var(--vscode-charts-red);
            animation: blink 1s infinite;
        }
        
        @keyframes blink {
            0%, 50% { opacity: 1; }
            51%, 100% { opacity: 0.3; }
        }
        
        .timer-controls {
            display: flex;
            gap: 10px;
            justify-content: center;
            margin-bottom: 30px;
            flex-wrap: wrap;
        }
        
        .btn {
            background-color: var(--vscode-button-background);
            color: var(--vscode-button-foreground);
            border: none;
            padding: 8px 16px;
            border-radius: 4px;
            cursor: pointer;
            font-size: 14px;
        }
        
        .btn:hover {
            background-color: var(--vscode-button-hoverBackground);
        }
        
        .btn.primary {
            background-color: var(--vscode-charts-blue);
        }
        
        .btn.danger {
            background-color: var(--vscode-charts-red);
        }
        
        .btn.success {
            background-color: #2d5d3d;  /* Darker green */
        }
        
        .btn.warning {
            background-color: var(--vscode-charts-orange);
        }
        
        .members-section {
            margin-bottom: 20px;
            padding: 15px;
            border: 1px solid var(--vscode-widget-border);
            border-radius: 6px;
            background-color: var(--vscode-editor-inactiveSelectionBackground);
        }
        
        .member-buttons {
            margin-top: 10px;
            display: flex;
            gap: 10px;
        }
        
        .member-buttons .btn {
            flex: 1;
        }
        
        .members-section h3 {
            margin-top: 0;
            margin-bottom: 15px;
            color: var(--vscode-charts-purple);
        }
        
        .toggle-group {
            display: flex;
            flex-direction: column;
            gap: 10px;
        }
        
        .toggle-label {
            display: flex;
            align-items: center;
            gap: 8px;
            cursor: pointer;
        }
        
        .toggle-label input[type="checkbox"] {
            width: 16px;
            height: 16px;
            cursor: pointer;
        }
        
        .toggle-text {
            color: var(--vscode-foreground);
            font-size: 14px;
        }
        
        .time-setter {
            margin-bottom: 30px;
            padding: 20px;
            border: 1px solid var(--vscode-widget-border);
            border-radius: 6px;
            background-color: var(--vscode-editor-inactiveSelectionBackground);
        }
        
        .time-setter h3 {
            margin-top: 0;
            color: var(--vscode-charts-orange);
        }
        
        .time-input-group {
            display: flex;
            gap: 10px;
            align-items: center;
            margin-bottom: 15px;
        }
        
        .time-input {
            background-color: var(--vscode-input-background);
            color: var(--vscode-input-foreground);
            border: 1px solid var(--vscode-input-border);
            padding: 6px 8px;
            border-radius: 3px;
            width: 60px;
            text-align: center;
        }
        
        .preset-buttons {
            display: flex;
            gap: 5px;
            flex-wrap: wrap;
        }
        
        .preset-btn {
            background-color: var(--vscode-button-secondaryBackground);
            color: var(--vscode-button-secondaryForeground);
            border: none;
            padding: 4px 8px;
            border-radius: 3px;
            cursor: pointer;
            font-size: 12px;
        }
        
        .preset-btn:hover {
            background-color: var(--vscode-button-secondaryHoverBackground);
        }
        
        .members-section {
            padding: 20px;
            border: 1px solid var(--vscode-widget-border);
            border-radius: 6px;
            background-color: var(--vscode-editor-inactiveSelectionBackground);
        }
        
        .members-section h3 {
            margin-top: 0;
            color: var(--vscode-charts-green);
        }
        
        .member-list {
            list-style: none;
            padding: 0;
            margin: 0;
        }
        
        .member-item {
            padding: 8px 12px;
            margin-bottom: 5px;
            background-color: var(--vscode-list-inactiveSelectionBackground);
            border-radius: 4px;
            display: flex;
            align-items: center;
            gap: 8px;
        }
        
        .member-item.driver {
            border-left: 4px solid var(--vscode-charts-green);
            background-color: var(--vscode-list-activeSelectionBackground);
        }
        
        .member-item.navigator {
            border-left: 4px solid var(--vscode-charts-orange);
            background-color: var(--vscode-list-hoverBackground);
        }
        
        .member-item.regular {
            border-left: 2px solid var(--vscode-charts-gray);
            background-color: var(--vscode-editor-inactiveSelectionBackground);
            opacity: 0.8;
        }
        
        .member-avatar {
            width: 24px;
            height: 24px;
            border-radius: 50%;
            background-color: var(--vscode-charts-blue);
            display: flex;
            align-items: center;
            justify-content: center;
            color: white;
            font-weight: bold;
            font-size: 12px;
        }
        
        .no-members {
            color: var(--vscode-descriptionForeground);
            font-style: italic;
            text-align: center;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="timer-display">
            <div class="timer-time" id="timerDisplay">05:00</div>
            <div id="timerStatus">Ready to start</div>
        </div>
        
        <div class="timer-controls">
            <button class="btn primary" id="startBtn" onclick="toggleTimer()">Start</button>
            <button class="btn success" id="rotateBtn" onclick="rotateRoles()">Rotate</button>
            <button class="btn" id="resetBtn" onclick="resetTimer()">Reset</button>
        </div>
        
        <div class="time-setter">
            <h3>Set Timer Duration</h3>
            <div class="time-input-group">
                <input type="number" class="time-input" id="minutesInput" min="0.1" max="60" step="1" value="5">
                <label>minutes</label>
                <button class="btn" onclick="setTime()">Set</button>
            </div>
            <div class="preset-buttons">
                <button class="preset-btn" onclick="setPreset(2)">2m</button>
                <button class="preset-btn" onclick="setPreset(5)">5m</button>
                <button class="preset-btn" onclick="setPreset(10)">10m</button>
                <button class="preset-btn" onclick="setPreset(15)">15m</button>
                <button class="preset-btn" onclick="setPreset(25)">25m</button>
            </div>
        </div>
        
        <div class="members-section">
            <h3>Group Members</h3>
            <ul class="member-list" id="membersList">
                <li class="no-members">No Live Share session active</li>
            </ul>
            <div class="member-buttons">
                <button class="btn" id="addMemberBtn" onclick="addMember()">Add Member</button>
                <button class="btn" id="clearMembersBtn" onclick="clearMembers()">Clear All</button>
            </div>
        </div>
        
        <div class="settings-section">
            <h3>Rotation Settings</h3>
            <div class="toggle-group">
                <label class="toggle-label">
                    <input type="checkbox" id="rotateDriverToggle" onchange="toggleRotateDriver()">
                    <span class="toggle-text">Rotate Driver</span>
                </label>
                <label class="toggle-label">
                    <input type="checkbox" id="startTimerOnRotateToggle" onchange="toggleStartTimerOnRotate()">
                    <span class="toggle-text">Start Timer on Rotate</span>
                </label>
            </div>
        </div>
    </div>

    <script>
        const vscode = acquireVsCodeApi();
        let currentTimeLeft = 300; // 5 minutes in seconds
        let isRunning = false;

        // Debug: Log that script is running
        console.log('Group Programming Timer webview script loaded');
        
        // Test if vscode API is available
        if (vscode) {
            console.log('VS Code API is available');
        } else {
            console.error('VS Code API is NOT available');
        }

        function toggleTimer() {
            console.log('Toggle timer clicked');
            if (isRunning) {
                vscode.postMessage({ command: 'stopTimer' });
            } else {
                vscode.postMessage({ command: 'startTimer' });
            }
        }

        function addMember() {
            console.log('Add member clicked');
            vscode.postMessage({ command: 'addMember' });
        }

        function clearMembers() {
            console.log('Clear members clicked');
            vscode.postMessage({ command: 'clearMembers' });
        }

        function rotateRoles() {
            console.log('Rotate roles clicked');
            vscode.postMessage({ command: 'rotateRoles' });
        }

        function resetTimer() {
            console.log('Reset timer clicked');
            vscode.postMessage({ command: 'resetTimer' });
        }

        function toggleRotateDriver() {
            console.log('Toggle rotate driver clicked');
            vscode.postMessage({ command: 'toggleRotateDriver' });
        }

        function toggleStartTimerOnRotate() {
            console.log('Toggle start timer on rotate clicked');
            vscode.postMessage({ command: 'toggleStartTimerOnRotate' });
        }

        function setTime() {
            const minutes = parseFloat(document.getElementById('minutesInput').value);
            console.log('Set time clicked, minutes:', minutes);
            if (minutes && minutes > 0) {
                vscode.postMessage({ command: 'setTime', minutes: minutes });
            } else {
                console.log('Invalid minutes value');
            }
        }

        function setPreset(minutes) {
            console.log('Preset clicked:', minutes);
            document.getElementById('minutesInput').value = minutes;
            setTime();
        }

        function testMessage() {
            console.log('Test button clicked!');
            vscode.postMessage({ command: 'alert', text: 'Test message from webview!' });
        }

        function formatTime(seconds) {
            const mins = Math.floor(seconds / 60);
            const secs = seconds % 60;
            return mins.toString().padStart(2, '0') + ':' + secs.toString().padStart(2, '0');
        }

        function updateDisplay(timeLeft, running, members = []) {
            currentTimeLeft = timeLeft;
            isRunning = running;
            
            const timerDisplay = document.getElementById('timerDisplay');
            const timerStatus = document.getElementById('timerStatus');
            const startBtn = document.getElementById('startBtn');
            
            timerDisplay.textContent = formatTime(timeLeft);
            
            if (timeLeft <= 0) {
                timerDisplay.classList.add('expired');
                timerStatus.textContent = 'Time is up! Rotate roles!';
            } else {
                timerDisplay.classList.remove('expired');
                timerStatus.textContent = running ? 'Running...' : 'Ready';
            }
            
            // Update button text and state
            startBtn.textContent = running ? 'Stop' : 'Start';
            startBtn.disabled = false; // Always enabled for toggle
            
            updateMembersList(members);
        }

        function updateMembersList(members) {
            const membersList = document.getElementById('membersList');
            
            if (members.length === 0) {
                membersList.innerHTML = '<li class="no-members">No group members added</li>';
                return;
            }
            
            membersList.innerHTML = members.map(member => {
                const initial = member.charAt(0).toUpperCase();
                const isDriver = member.includes('(Driver)');
                const isNavigator = member.includes('(Navigator)');
                const isRegular = member.includes('(Regular)');
                const cssClass = isDriver ? 'driver' : (isNavigator ? 'navigator' : (isRegular ? 'regular' : ''));
                
                return '<li class="member-item ' + cssClass + '">' +
                    '<div class="member-avatar">' + initial + '</div>' +
                    '<span>' + member + '</span>' +
                    '</li>';
            }).join('');
        }

        // Listen for messages from the extension
        window.addEventListener('message', event => {
            const message = event.data;
            console.log('Webview received message:', message);
            switch (message.command) {
                case 'updateTimer':
                    updateDisplay(message.timeLeft, message.isRunning, message.members);
                    break;
                case 'updateSettings':
                    updateSettingsDisplay(message.rotateDriver, message.startTimerOnRotate);
                    break;
            }
        });

        function updateSettingsDisplay(rotateDriver, startTimerOnRotate) {
            const rotateDriverToggle = document.getElementById('rotateDriverToggle');
            const startTimerOnRotateToggle = document.getElementById('startTimerOnRotateToggle');
            
            if (rotateDriverToggle) {
                rotateDriverToggle.checked = rotateDriver;
            }
            if (startTimerOnRotateToggle) {
                startTimerOnRotateToggle.checked = startTimerOnRotate;
            }
        }

        // Initialize display on load
        console.log('Webview loaded, sending ready message');
        vscode.postMessage({ command: 'ready' });

        // Add a simple test to verify the webview is working
        document.addEventListener('DOMContentLoaded', function() {
            console.log('DOM loaded');
        });

        // Test the buttons immediately
        setTimeout(() => {
            console.log('Testing button setup...');
            const startBtn = document.getElementById('startBtn');
            const setBtn = document.querySelector('button[onclick="setTime()"]');
            console.log('Start button found:', !!startBtn);
            console.log('Set button found:', !!setBtn);
        }, 1000);
    </script>
</body>
</html>`;
    }
}