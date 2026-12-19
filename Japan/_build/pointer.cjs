// Find a clickable interior point even for concave shapes and tiny island groups.
async function point(land) {
  return land.evaluate(el=>{
    const {left,top,right,bottom} = el.getBoundingClientRect();
    const id = el.dataset.id;
    for (const margin of [5,2,0]) {
      const step = margin || 1;
      for (let y=Math.max(0,top)+.5;y<Math.min(bottom,innerHeight);y+=step) {
        for (let x=Math.max(0,left)+.5;x<Math.min(right,innerWidth);x+=step) {
          if ([[0,0],[0,margin],[margin,0],[0,-margin],[-margin,0]].every(([dx,dy])=>
            document.elementFromPoint(x+dx,y+dy)?.dataset.id===id)) return [x,y];
        }
      }
    }
    return null;
  });
}

async function visit(page,view,id) {
  const land = page.locator("#"+view+" path[data-id="+id+"]");
  let coords = await point(land);
  if (!coords && view==="main") {
    // Pan land clear of the inset panels on narrow screens.
    await page.mouse.move(160,550);
    await page.mouse.down();
    await page.mouse.move(85,520,{steps:3});
    await page.mouse.up();
    coords = await point(land);
  }
  if (!coords) throw Error("No visible point for "+id);
  await page.mouse.click(...coords);
  await page.clock.fastForward(500);
  await page.locator("#"+view+" path[data-id="+id+"][aria-pressed=true]").waitFor();
}

module.exports = {point,visit};
