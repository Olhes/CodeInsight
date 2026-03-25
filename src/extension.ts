import * as vscode from 'vscode';
import { parse } from '@babel/parser';
import * as t from '@babel/types';

export function activate(context: vscode.ExtensionContext) {
    console.log('CodeLens Visualizer is now active!');

    let disposable = vscode.commands.registerCommand('codelens.visualize', () => {
        const editor = vscode.window.activeTextEditor;
        if (!editor) {
            vscode.window.showErrorMessage('No active editor found');
            return;
        }

        const selection = editor.selection;
        const selectedText = editor.document.getText(selection);

        if (!selectedText.trim()) {
            vscode.window.showWarningMessage('Please select some code to visualize');
            return;
        }

        try {
            const ast = parse(selectedText, {
                sourceType: 'module',
                plugins: ['jsx', 'typescript']
            });

            const visualizationData = analyzeAST(ast);
            showVisualizationPanel(context.extensionUri, visualizationData, selectedText);
        } catch (error) {
            vscode.window.showErrorMessage(`Failed to parse code: ${error}`);
        }
    });

    context.subscriptions.push(disposable);
}

function analyzeAST(ast: t.Node): VisualizationData {
    const nodes: VisualNode[] = [];
    const hierarchy: { [nodeId: string]: string[] } = {};
    let maxLevel = 0;
    
    function traverse(node: t.Node, parent?: string, level: number = 0): string {
        const nodeId = `node-${nodes.length}`;
        maxLevel = Math.max(maxLevel, level);
        
        // Handle different node types
        if (t.isVariableDeclaration(node)) {
            nodes.push({
                id: nodeId,
                type: 'variable',
                label: `Variable Declaration`,
                data: {
                    kind: node.kind,
                    declarations: node.declarations.map((dec: any) => ({
                        name: (dec.id as t.Identifier).name,
                        value: getNodeValue(dec.init)
                    }))
                },
                parent,
                level,
                children: []
            });
        } else if (t.isFunctionDeclaration(node)) {
            nodes.push({
                id: nodeId,
                type: 'function',
                label: `Function: ${(node.id as t.Identifier).name}`,
                data: {
                    params: node.params.map((param: any) => (param as t.Identifier).name),
                    body: node.body.type
                },
                parent,
                level,
                children: []
            });
        } else if (t.isIfStatement(node)) {
            nodes.push({
                id: nodeId,
                type: 'conditional',
                label: 'Conditional (if)',
                data: {
                    test: getNodeValue(node.test)
                },
                parent,
                level,
                children: []
            });
        } else if (t.isForStatement(node) || t.isWhileStatement(node)) {
            nodes.push({
                id: nodeId,
                type: 'loop',
                label: `Loop (${node.type})`,
                data: {
                    test: getNodeValue(node.test)
                },
                parent,
                level,
                children: []
            });
        } else if (t.isIdentifier(node)) {
            nodes.push({
                id: nodeId,
                type: 'identifier',
                label: `Identifier: ${node.name}`,
                data: { name: node.name },
                parent,
                level,
                children: []
            });
        } else if (t.isStringLiteral(node) || t.isNumericLiteral(node) || t.isBooleanLiteral(node)) {
            nodes.push({
                id: nodeId,
                type: 'literal',
                label: `Literal: ${getNodeValue(node)}`,
                data: { value: getNodeValue(node) },
                parent,
                level,
                children: []
            });
        } else if (t.isBinaryExpression(node)) {
            nodes.push({
                id: nodeId,
                type: 'expression',
                label: `Expression: ${node.operator}`,
                data: {
                    operator: node.operator,
                    left: getNodeValue(node.left),
                    right: getNodeValue(node.right)
                },
                parent,
                level,
                children: []
            });
        } else {
            // Generic node for other types
            nodes.push({
                id: nodeId,
                type: 'expression',
                label: node.type,
                data: { nodeType: node.type },
                parent,
                level,
                children: []
            });
        }

        // Build hierarchy
        if (parent) {
            if (!hierarchy[parent]) {
                hierarchy[parent] = [];
            }
            hierarchy[parent].push(nodeId);
        }

        // Traverse children and collect their IDs
        const childIds: string[] = [];
        for (const key in node) {
            const child = (node as any)[key];
            if (Array.isArray(child)) {
                child.forEach(item => {
                    if (typeof item === 'object' && item && typeof item.type === 'string') {
                        const childId = traverse(item, nodeId, level + 1);
                        childIds.push(childId);
                    }
                });
            } else if (typeof child === 'object' && child && typeof child.type === 'string') {
                const childId = traverse(child, nodeId, level + 1);
                childIds.push(childId);
            }
        }
        
        // Update node with children
        const currentNode = nodes.find(n => n.id === nodeId);
        if (currentNode) {
            currentNode.children = childIds;
        }
        
        return nodeId;
    }

    traverse(ast);
    return { nodes, hierarchy, maxLevel };
}

function getNodeValue(node: t.Node | null | undefined): string {
    if (!node) return 'undefined';
    
    if (t.isStringLiteral(node)) return `"${node.value}"`;
    if (t.isNumericLiteral(node)) return node.value.toString();
    if (t.isBooleanLiteral(node)) return node.value.toString();
    if (t.isIdentifier(node)) return node.name;
    if (t.isBinaryExpression(node)) {
        return `${getNodeValue(node.left)} ${node.operator} ${getNodeValue(node.right)}`;
    }
    
    return node.type;
}

function showVisualizationPanel(extensionUri: vscode.Uri, data: VisualizationData, originalCode: string) {
    const panel = vscode.window.createWebviewPanel(
        'codelensVisualization',
        'CodeLens Visualizer',
        vscode.ViewColumn.Two,
        {
            enableScripts: true,
            retainContextWhenHidden: true
        }
    );

    panel.webview.html = getWebviewContent(extensionUri, data, originalCode);
}

interface VisualNode {
    id: string;
    type: 'variable' | 'function' | 'conditional' | 'loop' | 'identifier' | 'literal' | 'expression';
    label: string;
    data: any;
    parent?: string;
    children?: string[];
    level: number;
    expanded?: boolean;
}

interface VisualizationData {
    nodes: VisualNode[];
    hierarchy: {
        [nodeId: string]: string[];
    };
    maxLevel: number;
}

function getWebviewContent(extensionUri: vscode.Uri, data: VisualizationData, originalCode: string): string {
    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>CodeLens Visualizer - Grokking Style</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
        
        body {
            font-family: 'Comic Sans MS', 'Chalkboard SE', 'Comic Neue', sans-serif;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            min-height: 100vh;
            padding: 20px;
        }
        
        .container {
            display: flex;
            gap: 20px;
            height: calc(100vh - 40px);
        }
        
        .code-panel {
            flex: 1;
            background: white;
            border-radius: 20px;
            padding: 20px;
            box-shadow: 0 8px 32px rgba(0,0,0,0.1);
            overflow: auto;
            border: 3px solid #333;
        }
        
        .visualization-panel {
            flex: 2;
            background: white;
            border-radius: 20px;
            padding: 20px;
            box-shadow: 0 8px 32px rgba(0,0,0,0.1);
            overflow: auto;
            border: 3px solid #333;
            position: relative;
        }
        
        .canvas-container {
            position: relative;
            width: 100%;
            height: 600px;
            background: #faf8f3;
            border-radius: 15px;
            border: 2px dashed #ccc;
            overflow: hidden;
        }
        
        #astCanvas {
            width: 100%;
            height: 100%;
        }
        
        .controls {
            margin-top: 20px;
            display: flex;
            gap: 10px;
            flex-wrap: wrap;
        }
        
        .btn {
            padding: 12px 20px;
            background: #ff6b6b;
            color: white;
            border: none;
            border-radius: 25px;
            font-size: 16px;
            font-weight: bold;
            cursor: pointer;
            transition: all 0.3s ease;
            box-shadow: 0 4px 15px rgba(255,107,107,0.3);
        }
        
        .btn:hover {
            transform: translateY(-2px);
            box-shadow: 0 6px 20px rgba(255,107,107,0.4);
        }
        
        .btn:active {
            transform: translateY(0);
        }
        
        .btn.secondary {
            background: #4ecdc4;
            box-shadow: 0 4px 15px rgba(78,205,196,0.3);
        }
        
        .btn.secondary:hover {
            box-shadow: 0 6px 20px rgba(78,205,196,0.4);
        }
        
        .level-indicator {
            padding: 10px 15px;
            background: #ffe66d;
            border-radius: 20px;
            font-weight: bold;
            color: #333;
            border: 2px solid #333;
        }
        
        pre {
            background: #f8f8f8;
            padding: 15px;
            border-radius: 10px;
            overflow-x: auto;
            font-size: 14px;
            font-family: 'Courier New', monospace;
            border: 2px solid #ddd;
        }
        
        h3 {
            margin-top: 0;
            color: #333;
            font-size: 24px;
            margin-bottom: 15px;
            text-align: center;
        }
        
        .node-info {
            position: absolute;
            background: white;
            border: 3px solid #333;
            border-radius: 15px;
            padding: 15px;
            box-shadow: 0 8px 25px rgba(0,0,0,0.2);
            z-index: 1000;
            display: none;
            min-width: 200px;
        }
        
        .node-info h4 {
            margin: 0 0 10px 0;
            color: #333;
            font-size: 18px;
        }
        
        .node-info p {
            margin: 5px 0;
            font-size: 14px;
        }
        
        /* Grokking Algorithms style elements */
        .function-box {
            fill: #4a90e2;
            stroke: #2c5aa0;
            stroke-width: 3;
        }
        
        .variable-box {
            fill: #7ed321;
            stroke: #5fb004;
            stroke-width: 3;
        }
        
        .conditional-diamond {
            fill: #f5a623;
            stroke: #d68910;
            stroke-width: 3;
        }
        
        .loop-circle {
            fill: #bd10e0;
            stroke: #9013fe;
            stroke-width: 3;
        }
        
        .identifier-ball {
            fill: #ff6b6b;
            stroke: #d64545;
            stroke-width: 2;
        }
        
        .literal-rect {
            fill: #50e3c2;
            stroke: #2fc4a2;
            stroke-width: 2;
        }
        
        .connection-line {
            stroke: #333;
            stroke-width: 2;
            fill: none;
        }
        
        .node-text {
            font-family: 'Comic Sans MS', cursive;
            font-size: 14px;
            font-weight: bold;
            fill: white;
            text-anchor: middle;
            dominant-baseline: middle;
        }
        
        .small-text {
            font-size: 12px;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="code-panel">
            <h3>📝 Original Code</h3>
            <pre>${originalCode}</pre>
        </div>
        <div class="visualization-panel">
            <h3>🎨 AST Visualization - Grokking Style</h3>
            <div class="level-indicator">
                Current Level: <span id="currentLevel">0</span> | Max Level: <span id="maxLevel">${data.maxLevel}</span>
            </div>
            <div class="canvas-container">
                <svg id="astCanvas"></svg>
            </div>
            <div class="controls">
                <button class="btn" onclick="expandLevel()">🔍 Show More</button>
                <button class="btn secondary" onclick="collapseLevel()">🔼 Show Less</button>
                <button class="btn secondary" onclick="resetView()">🔄 Reset View</button>
                <button class="btn" onclick="toggleAnimation()">✨ Toggle Animation</button>
            </div>
        </div>
    </div>
    
    <div class="node-info" id="nodeInfo"></div>
    
    <script>
        const data = ${JSON.stringify(data)};
        let currentLevel = 0;
        let expandedNodes = new Set();
        let animationEnabled = true;
        
        function initializeVisualization() {
            updateLevelIndicator();
            renderVisualization();
        }
        
        function updateLevelIndicator() {
            document.getElementById('currentLevel').textContent = currentLevel;
        }
        
        function renderVisualization() {
            const svg = document.getElementById('astCanvas');
            svg.innerHTML = '';
            
            const width = svg.clientWidth;
            const height = svg.clientHeight;
            
            // Create defs for gradients and filters
            const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
            
            // Add shadow filter
            const filter = document.createElementNS('http://www.w3.org/2000/svg', 'filter');
            filter.setAttribute('id', 'shadow');
            const feDropShadow = document.createElementNS('http://www.w3.org/2000/svg', 'feDropShadow');
            feDropShadow.setAttribute('dx', '2');
            feDropShadow.setAttribute('dy', '2');
            feDropShadow.setAttribute('stdDeviation', '3');
            feDropShadow.setAttribute('flood-opacity', '0.3');
            filter.appendChild(feDropShadow);
            defs.appendChild(filter);
            svg.appendChild(defs);
            
            // Get root nodes (level 0)
            const rootNodes = data.nodes.filter(node => node.level === 0);
            
            // Calculate positions
            const nodeWidth = 120;
            const nodeHeight = 60;
            const horizontalSpacing = 150;
            const verticalSpacing = 100;
            
            // Render nodes level by level
            renderLevel(rootNodes, width / 2, 50, width, 0);
        }
        
        function renderLevel(nodes, centerX, startY, containerWidth, level) {
            if (nodes.length === 0) return;
            
            const nodeWidth = 120;
            const horizontalSpacing = containerWidth / (nodes.length + 1);
            
            nodes.forEach((node, index) => {
                const x = centerX - containerWidth/2 + horizontalSpacing * (index + 1);
                const y = startY;
                
                // Create visual element based on node type
                const element = createNodeElement(node, x, y, nodeWidth);
                if (element) {
                    document.getElementById('astCanvas').appendChild(element);
                }
                
                // Render children if this node is expanded or level <= currentLevel
                if (node.children && node.children.length > 0 && 
                    (expandedNodes.has(node.id) || level < currentLevel)) {
                    const childNodes = data.nodes.filter(n => node.children.includes(n.id));
                    
                    // Draw connections to children
                    node.children.forEach(childId => {
                        const childNode = data.nodes.find(n => n.id === childId);
                        if (childNode) {
                            const childX = centerX - containerWidth/2 + horizontalSpacing * (index + 1);
                            const childY = startY + 100;
                            drawConnection(x + 60, y + 60, childX + 60, childY);
                        }
                    });
                    
                    // Recursively render children
                    setTimeout(() => {
                        renderLevel(childNodes, x + 60, startY + 100, horizontalSpacing * 1.5, level + 1);
                    }, animationEnabled ? 200 : 0);
                }
            });
        }
        
        function createNodeElement(node, x, y, width) {
            const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
            g.setAttribute('transform', \`translate(\${x}, \${y})\`);
            g.setAttribute('data-node-id', node.id);
            g.style.cursor = 'pointer';
            
            let shape;
            const height = 60;
            
            switch(node.type) {
                case 'function':
                    shape = createFunctionBox(0, 0, width, height);
                    break;
                case 'variable':
                    shape = createVariableBox(0, 0, width, height);
                    break;
                case 'conditional':
                    shape = createConditionalDiamond(width/2, height/2, 40);
                    break;
                case 'loop':
                    shape = createLoopCircle(width/2, height/2, 35);
                    break;
                case 'identifier':
                    shape = createIdentifierBall(width/2, height/2, 25);
                    break;
                case 'literal':
                    shape = createLiteralRect(0, 0, width, height);
                    break;
                default:
                    shape = createExpressionBox(0, 0, width, height);
            }
            
            if (shape) {
                g.appendChild(shape);
                
                // Add text
                const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
                text.setAttribute('x', width/2);
                text.setAttribute('y', height/2);
                text.setAttribute('class', 'node-text small-text');
                text.textContent = node.label.length > 15 ? node.label.substring(0, 12) + '...' : node.label;
                g.appendChild(text);
                
                // Add hover events
                g.addEventListener('mouseenter', (e) => showNodeInfo(e, node));
                g.addEventListener('mouseleave', hideNodeInfo);
                g.addEventListener('click', () => toggleNodeExpansion(node.id));
            }
            
            return g;
        }
        
        function createFunctionBox(x, y, width, height) {
            const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
            rect.setAttribute('x', x);
            rect.setAttribute('y', y);
            rect.setAttribute('width', width);
            rect.setAttribute('height', height);
            rect.setAttribute('rx', '15');
            rect.setAttribute('class', 'function-box');
            rect.setAttribute('filter', 'url(#shadow)');
            return rect;
        }
        
        function createVariableBox(x, y, width, height) {
            const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
            rect.setAttribute('x', x);
            rect.setAttribute('y', y);
            rect.setAttribute('width', width);
            rect.setAttribute('height', height);
            rect.setAttribute('rx', '10');
            rect.setAttribute('class', 'variable-box');
            rect.setAttribute('filter', 'url(#shadow)');
            return rect;
        }
        
        function createConditionalDiamond(cx, cy, size) {
            const diamond = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
            const points = \`\${cx},\${cy-size} \${cx+size},\${cy} \${cx},\${cy+size} \${cx-size},\${cy}\`;
            diamond.setAttribute('points', points);
            diamond.setAttribute('class', 'conditional-diamond');
            diamond.setAttribute('filter', 'url(#shadow)');
            return diamond;
        }
        
        function createLoopCircle(cx, cy, radius) {
            const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
            circle.setAttribute('cx', cx);
            circle.setAttribute('cy', cy);
            circle.setAttribute('r', radius);
            circle.setAttribute('class', 'loop-circle');
            circle.setAttribute('filter', 'url(#shadow)');
            return circle;
        }
        
        function createIdentifierBall(cx, cy, radius) {
            const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
            circle.setAttribute('cx', cx);
            circle.setAttribute('cy', cy);
            circle.setAttribute('r', radius);
            circle.setAttribute('class', 'identifier-ball');
            circle.setAttribute('filter', 'url(#shadow)');
            return circle;
        }
        
        function createLiteralRect(x, y, width, height) {
            const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
            rect.setAttribute('x', x);
            rect.setAttribute('y', y);
            rect.setAttribute('width', width);
            rect.setAttribute('height', height);
            rect.setAttribute('rx', '8');
            rect.setAttribute('class', 'literal-rect');
            rect.setAttribute('filter', 'url(#shadow)');
            return rect;
        }
        
        function createExpressionBox(x, y, width, height) {
            const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
            rect.setAttribute('x', x);
            rect.setAttribute('y', y);
            rect.setAttribute('width', width);
            rect.setAttribute('height', height);
            rect.setAttribute('rx', '5');
            rect.setAttribute('fill', '#95a5a6');
            rect.setAttribute('stroke', '#7f8c8d');
            rect.setAttribute('stroke-width', '2');
            rect.setAttribute('filter', 'url(#shadow)');
            return rect;
        }
        
        function drawConnection(x1, y1, x2, y2) {
            const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
            line.setAttribute('x1', x1);
            line.setAttribute('y1', y1);
            line.setAttribute('x2', x2);
            line.setAttribute('y2', y2);
            line.setAttribute('class', 'connection-line');
            line.setAttribute('stroke-dasharray', '5,5');
            document.getElementById('astCanvas').appendChild(line);
        }
        
        function showNodeInfo(event, node) {
            const info = document.getElementById('nodeInfo');
            info.innerHTML = \`
                <h4>\${node.label}</h4>
                <p><strong>Type:</strong> \${node.type}</p>
                <p><strong>Level:</strong> \${node.level}</p>
                <p><strong>Children:</strong> \${node.children ? node.children.length : 0}</p>
                <p><strong>Data:</strong> \${JSON.stringify(node.data, null, 2)}</p>
            \`;
            info.style.display = 'block';
            info.style.left = event.pageX + 10 + 'px';
            info.style.top = event.pageY + 10 + 'px';
        }
        
        function hideNodeInfo() {
            document.getElementById('nodeInfo').style.display = 'none';
        }
        
        function toggleNodeExpansion(nodeId) {
            if (expandedNodes.has(nodeId)) {
                expandedNodes.delete(nodeId);
            } else {
                expandedNodes.add(nodeId);
            }
            renderVisualization();
        }
        
        function expandLevel() {
            if (currentLevel < data.maxLevel) {
                currentLevel++;
                updateLevelIndicator();
                renderVisualization();
            }
        }
        
        function collapseLevel() {
            if (currentLevel > 0) {
                currentLevel--;
                updateLevelIndicator();
                renderVisualization();
            }
        }
        
        function resetView() {
            currentLevel = 0;
            expandedNodes.clear();
            updateLevelIndicator();
            renderVisualization();
        }
        
        function toggleAnimation() {
            animationEnabled = !animationEnabled;
            renderVisualization();
        }
        
        // Initialize on load
        document.addEventListener('DOMContentLoaded', initializeVisualization);
        
        // Handle window resize
        window.addEventListener('resize', renderVisualization);
    </script>
</body>
</html>`;
}

function getNodeIcon(type: string): string {
    const icons = {
        'variable': '📦',
        'function': '⚙️',
        'conditional': '🔀',
        'loop': '🔄'
    };
    return icons[type as keyof typeof icons] || '📄';
}

function formatNodeDetails(node: VisualNode): string {
    switch(node.type) {
        case 'variable':
            return node.data.declarations.map((dec: any) => 
                dec.name + ' = ' + dec.value
            ).join('<br>');
        case 'function':
            return 'Parameters: ' + node.data.params.join(', ');
        case 'conditional':
            return 'Condition: ' + node.data.test;
        case 'loop':
            return 'Condition: ' + node.data.test;
        default:
            return JSON.stringify(node.data, null, 2);
    }
}

export function deactivate() {}
