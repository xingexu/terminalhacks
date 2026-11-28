export function paintVoiceWave(ctx: CanvasRenderingContext2D, width: number, height: number, time: number, energy: number) {
  const ink = ctx.createLinearGradient(0, 0, width, 0);
  ink.addColorStop(0, '#79d5c700');
  ink.addColorStop(.15, '#83cbbd');
  ink.addColorStop(.46, '#d6fff2');
  ink.addColorStop(.68, '#bfb9ff');
  ink.addColorStop(.88, '#aaa1ed');
  ink.addColorStop(1, '#aaa1ed00');
  ctx.strokeStyle = ink;
  const amplitude = height * (.29 + energy * .14);
  for (let strand = 0; strand < 27; strand++) {
    const lane = strand / 26;
    ctx.beginPath();
    for (let x = 0; x <= width; x += 3) {
      const u = x / width;
      const envelope = Math.sin(Math.PI * u) ** 1.6;
      const twist = Math.sin(u * 12 - time + lane * 4.2);
      const fold = Math.cos(u * 19 + time * .67 - lane * 2.8);
      const y = height * (.5 + (.14 + energy * .08) * Math.sin(u * 8 + time * .53) * envelope)
        + amplitude * envelope * (twist * .69 + fold * .27);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    const rim = strand === 0 || strand === 26;
    ctx.lineWidth = rim ? 1.65 : .85;
    ctx.globalAlpha = rim ? .93 : .33;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
