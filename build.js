const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname, name), 'utf8');

const game = read('shell.html')
  .replace('/*VISUAL_FINISH*/', () => read('visual-finish.css'))
  .replace('/*ENGINE*/', () => read('engine.js'))
  .replace('/*SCENE*/', () => read('scene.js'))
  .replace('/*AUDIO*/', () => read('audio.js'))
  .replace('/*APP*/', () => read('app.js'));

fs.writeFileSync(path.join(__dirname, 'Play-Silver-City.html'), game.replaceAll('<!--WEB-->', '').replace('/*CLOUD*/', ''));

const webDirectory = path.join(__dirname, 'web', 'silver-city', 'play');
fs.mkdirSync(webDirectory, { recursive: true });
fs.writeFileSync(path.join(webDirectory, 'index.html'), game
  .replace('/*CLOUD*/', () => read('cloud.js'))
  .replace('<html lang="en">', '<html lang="en" data-edition="web">')
  .replace('<title>Silver City | Lower Section Rescue</title>', '<title>Play Silver City | CIN Studios</title>')
  .replace('<!--WEB-->', '<nav class="studio-nav" aria-label="CIN Studios"><a href="../../">CIN Studios</a><span>Silver City</span></nav><section id="cloud-account" hidden aria-label="Player account"></section>')
  .replace('<small>CIN Entertainment</small><h1>Silver City</h1>', '<h1>Silver City</h1><p>Lower Section Rescue</p>')
  .replace('Lower Section Rescue · 3D field build · Last Light · Departure Platform', 'Silver City · CIN Entertainment'));
