const http = require('http');
const fs = require('fs');
const path = require('path');

const server = http.createServer((req, res) => {
  let safeUrl = req.url.split('?')[0];
  if (safeUrl === '/') safeUrl = '/index.html';
  
  let filePath = path.join(__dirname, 'out', safeUrl);
  
  // If no extension, try loading the .html file or fallback to index.html (Next.js routing)
  if (!path.extname(filePath)) {
    let htmlPath = filePath + '.html';
    if (fs.existsSync(htmlPath)) {
      filePath = htmlPath;
    } else {
      filePath = path.join(__dirname, 'out', 'index.html');
    }
  }
  
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not Found');
      return;
    }
    
    let contentType = 'text/html; charset=utf-8';
    const ext = path.extname(filePath).toLowerCase();
    if (ext === '.js') contentType = 'application/javascript; charset=utf-8';
    else if (ext === '.css') contentType = 'text/css; charset=utf-8';
    else if (ext === '.png') contentType = 'image/png';
    else if (ext === '.jpg' || ext === '.jpeg') contentType = 'image/jpeg';
    else if (ext === '.svg') contentType = 'image/svg+xml';
    else if (ext === '.json') contentType = 'application/json; charset=utf-8';
    
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(data);
  });
});

// Bind to 0.0.0.0 to allow connection from the browser subagent container
server.listen(9005, '0.0.0.0', () => {
  console.log('Production preview server running at http://0.0.0.0:9005');
});
