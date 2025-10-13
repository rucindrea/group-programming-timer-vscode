# Group Programming Timer

A VS Code extension for group programming sessions (also called "mob programming" or "ensemble programming" sessions).

## Features

- ⏱️ **Customizable Timer** - Set timer duration with presets (2m, 5m, 10m, 15m, 25m) or custom decimal values
- 👥 **Role Management** - Track Driver, Navigator, and Regular members
- 🔄 **Role Rotation** - Automatically rotate roles with configurable settings
- 📊 **Status Bar Integration** - Shows timer state and current navigator
- ⚙️ **Configurable Settings** - Toggle rotation behaviors and timer start options

## Installation

### From Release
1. Download the latest `.vsix` file from the [Releases](../../releases) page
2. Open VS Code
3. Press `Cmd+Shift+P` (macOS) or `Ctrl+Shift+P` (Windows/Linux)
4. Type "Extensions: Install from VSIX..."
5. Select the downloaded `.vsix` file

### From Source
1. Clone this repository
2. Run `npm install`
3. Run `npm run compile`
4. Run `vsce package`
5. Install the generated `.vsix` file

## Usage

### Quick Start
1. Open the timer panel: `Cmd+Shift+P` → "GroupTimer: Open GroupTimer"
2. Add team members using the "Add Member" button
3. Set your desired timer duration
4. Click "Start" to begin the session
5. Use "Rotate" to switch Driver/Navigator roles

### Keyboard Shortcuts
- `Cmd+Shift+T` (macOS) / `Ctrl+Shift+T` (Windows/Linux): Toggle timer
- `Cmd+Shift+G` (macOS) / `Ctrl+Shift+G` (Windows/Linux): Open timer panel

### Role System
- **Driver**: The person actively typing/coding
- **Navigator**: The person guiding and reviewing
- **Regular**: Other participants observing and contributing

### Settings
Configure the extension behavior in VS Code Settings (`groupProgrammingTimer.*`):
- **Rotate Driver**: Include Driver in role rotation
- **Start Timer on Rotate**: Automatically start timer when rotating roles
- **Show in Status Bar**: Display timer in VS Code status bar
- **Default Duration**: Set default timer duration in minutes

## Commands

All commands are available in the Command Palette under "GroupTimer":
- Start Timer
- Stop Timer  
- Reset Timer
- Toggle Timer
- Open GroupTimer Panel
- Set Timer Duration
- Add Member
- Remove Member
- Clear All Members
- Rotate Roles

## Development

### Requirements
- Node.js
- VS Code Extension Development Host

### Setup
```bash
git clone https://github.com/rucindrea/group-programming-timer-vscode.git
cd group-programming-timer-vscode
npm install
npm run compile
```

### Running the Extension
1. Open the project in VS Code
2. Press `F5` to open a new Extension Development Host window
3. Test the extension in the new window

## Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Acknowledgments

- Inspired by the mob programming and ensemble programming practices
- Built for teams practicing collaborative coding techniques