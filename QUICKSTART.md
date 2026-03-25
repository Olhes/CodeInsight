# Quick Start Guide

## Testing the Extension

1. **Open in VS Code**: Open this folder in VS Code

2. **Build the Extension**: 
   ```bash
   npm run compile
   ```

3. **Run in Debug Mode**:
   - Press `F5` or go to Run > Start Debugging
   - This opens a new VS Code window (Extension Development Host)

4. **Test the Visualization**:
   - Open the test file: `test-examples/sample.js`
   - Select any code snippet (e.g., `let name = "John";`)
   - Press `Ctrl+Shift+V` or right-click > "Visualize Selected Code"
   - The visualization panel will appear on the right

## Example Code to Test

Try selecting these different code patterns:

### Variables
```javascript
let name = "John";
const age = 25;
var isActive = true;
```

### Functions
```javascript
function greetUser(userName) {
    return "Hello, " + userName;
}
```

### Conditionals
```javascript
if (userName) {
    return "Hello, " + userName;
} else {
    return "Hello, Guest!";
}
```

### Loops
```javascript
for (let i = 0; i < 5; i++) {
    console.log("Count: " + i);
}
```

## Expected Output

Each selection should show:
- **Left Panel**: Original selected code
- **Right Panel**: Visual representation with icons and structured information

## Troubleshooting

- **No visualization appears**: Make sure you have code selected
- **Extension not loading**: Check the developer console for errors
- **Compilation errors**: Run `npm install` and `npm run compile`

## Next Steps

- Test with your own JavaScript/TypeScript code
- Try complex nested structures
- Provide feedback for improvements
