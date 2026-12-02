// Placeholder: later sessions build the real game here.
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

ctx.fillStyle = '#5a3a22';
ctx.fillRect(0, 0, canvas.width, canvas.height);

ctx.fillStyle = '#f3e9d2';
ctx.font = '64px serif';
ctx.textAlign = 'center';
ctx.textBaseline = 'middle';
ctx.fillText('Verdant Acres', canvas.width / 2, canvas.height / 2);
