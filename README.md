# CodeLens Visualizer

A VS Code extension that visualizes code structure using AST (Abstract Syntax Tree) parsing instead of AI interpretation.

## Features

- **AST-based Analysis**: Uses Babel parser for accurate code structure extraction
- **Visual Representation**: Maps code elements to intuitive visual components
- **Real-time Visualization**: Select code and instantly see its structure
- **Support for Multiple Constructs**: Variables, functions, conditionals, and loops

## Visual Mapping

| Code Element | Visual Representation |
|--------------|---------------------|
| Variable (`let x = 5`) | 📦 Box with name and value compartments |
| Function (`function`) | ⚙️ Machine with inputs (parameters) and output |
| Conditional (`if/else`) | 🔀 Forking path with traffic signal |
| Loop (`for/while`) | 🔄 Circular race track |
| Array/List | 📁 Connected file cabinets |

## Usage

1. Select any JavaScript/TypeScript code in your editor
2. Press `Ctrl+Shift+V` (or `Cmd+Shift+V` on Mac)
3. Or right-click and select "Visualize Selected Code"
4. View the visual representation in the side panel

## Installation

1. Clone this repository
2. Run `npm install` in the project directory
3. Press `F5` to open a new Extension Development Host window
4. Test the extension with the provided examples in `test-examples/`

## Development

### Architecture

```
User Selection → AST Parser → Visual Mapper → Webview Panel
```

1. **Capture**: Extension captures selected text
2. **Analysis**: Babel parser creates AST structure
3. **Translation**: AST nodes mapped to visual components
4. **Rendering**: Webview displays interactive visualization

### File Structure

```
├── src/
│   └── extension.ts          # Main extension logic
├── test-examples/
│   └── sample.js            # Test code examples
├── package.json             # Extension manifest
├── tsconfig.json           # TypeScript configuration
└── README.md               # This file
```

## MVP Status

✅ **Phase 1**: VS Code extension with sidebar panel
✅ **Phase 2**: Basic variable and assignment mapping
✅ **Phase 3**: AST integration for accurate parsing
✅ **Phase 4**: Function, conditional, and loop support
🔄 **Phase 5**: Interactive diagrams (React Flow integration)

## Future Enhancements

- **Interactive Diagrams**: Drag-and-drop visual components using React Flow
- **3D Visualization**: Three.js integration for immersive code exploration
- **Language Support**: Extend beyond JavaScript/TypeScript
- **Code Transformation**: Visual editing that updates source code
- **Animation**: Step-by-step execution visualization

## Inspired By

- **Python Tutor**: Memory and variable visualization
- **Mermaid.js**: Text-to-diagram generation
- **Polycodes**: 3D code city visualization

## Contributing

1. Fork the repository
2. Create a feature branch
3. Implement your changes
4. Add tests and documentation
5. Submit a pull request

## License

MIT License - see LICENSE file for details
