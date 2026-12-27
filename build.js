const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname, name), 'utf8');

const game = edition => read('shell.html')
  .replace('/*VISUAL_FINISH*/', () => read('visual-finish.css'))
  .replace('/*ENGINE*/', () => read('engine.js'))
  .replace('/*ROOK_MODELS*/', () => read(edition === 'web' ? 'character-roster-web-data.js' : 'character-roster-data.js'))
  .replace('/*RIGGED_MODEL*/', () => read('lighting.js') + '\n' + read('rigged-model.js') + '\n' + read('character-roster.js') + '\n' + read(edition === 'web' ? 'environment-web-data.js' : 'environment-data.js') + '\n' + read('environment-models.js') + '\n' + read('gpu-mesh.js') + '\n' + read('detail-pack-pin.js') + '\n' + read('detail-pack.js'))
  .replace('/*SCENE*/', () => read('scene.js'))
  .replace('/*AUDIO*/', () => read('audio.js'))
  .replace('/*APP*/', () => read('app.js'));

fs.writeFileSync(path.join(__dirname, 'Play-Silver-City.html'), game('desktop').replaceAll('<!--WEB-->', '').replace('/*CLOUD*/', ''));

const webDirectory = path.join(__dirname, 'web', 'silver-city', 'play');
fs.mkdirSync(webDirectory, { recursive: true });
fs.writeFileSync(path.join(webDirectory, 'index.html'), game('web')
  .replace('/*CLOUD*/', () => read('cloud.js'))
  .replace('<html lang="en">', '<html lang="en" data-edition="web">')
  .replace('<title>Silver City | Lower Section Rescue</title>', '<title>Play Silver City | CIN Studios</title>')
  .replace('<!--WEB-->', '<div class="studio-nav" aria-label="Game edition"><span>Silver City · Browser edition</span></div><section id="cloud-account" hidden aria-label="Player account"></section>')
  .replace('<small>CIN Entertainment</small><h1>Silver City</h1>', '<h1>Silver City</h1><p>Lower Section Rescue</p>')
  .replace('Lower Section Rescue · 3D field build · Last Light · Departure Platform', 'Silver City · CIN Entertainment'));
