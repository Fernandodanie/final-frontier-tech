import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { openTestBrowser, wait } from './browser-cdp.mjs';

const output = process.argv[3] || 'archive/2026-12-08/qa-fases/qa-fase-51';
const c = await openTestBrowser(Number(process.argv[2] || 9261));
const { page, navigate } = c;
const measurements = [];

try {
  for (const [width, height] of [[1920,900],[1366,768],[1280,720],[390,844]]) {
    const mobile = width < 900;
    await page.call('Emulation.setDeviceMetricsOverride', { width,height,mobile,deviceScaleFactor:1 });
    await page.call('Emulation.setTouchEmulationEnabled', { enabled:mobile });
    await navigate('http://localhost:5500/?cinematic=demo&quality=ultra&figura=' + width);
    await wait(350);
    const travel = await page.evaluate(`(() => {
      const layout=document.querySelector('.infra-layout'),figure=document.querySelector('.infra-art');
      const area=layout.getBoundingClientRect();
      const sticky=getComputedStyle(figure).position==='sticky';
      const top=sticky ? parseFloat(getComputedStyle(figure).top) : 0;
      const range=Math.max(0,area.height-figure.getBoundingClientRect().height);
      scrollTo({top:scrollY+area.top-top+(sticky?range/2:0),behavior:'instant'});
      return range;
    })()`);
    await wait(480);
    const row = await page.evaluate(`(() => {
      const svg=document.querySelector('.infra-art svg');
      const track=svg.querySelector('.infra-flow'),labels=[...svg.querySelectorAll('.infra-labels text')];
      const matrix=track.getScreenCTM();
      const crossings=labels.filter(label=>{
        const bounds=label.getBoundingClientRect();
        for(let i=0;i<=160;i++){
          const p=track.getPointAtLength(track.getTotalLength()*i/160);
          const projected=new DOMPoint(p.x,p.y).matrixTransform(matrix);
          if(projected.x>=bounds.left && projected.x<=bounds.right && projected.y>=bounds.top && projected.y<=bounds.bottom) return true;
        }
        return false;
      }).map(node=>node.textContent);
      const figure=document.querySelector('.infra-art');
      return {width:innerWidth,height:innerHeight,figure:figure.getBoundingClientRect().toJSON(),
        header:document.querySelector('.masthead').getBoundingClientRect().bottom,position:getComputedStyle(figure).position,crossings};
    })()`);
    assert.deepEqual(row.crossings,[]);
    if (mobile) assert.notEqual(row.position,'sticky');
    else {
      assert.equal(row.position,'sticky');
      assert.ok(travel > 0, JSON.stringify(row));
      assert.ok(row.figure.top>=row.header && row.figure.bottom<=height,JSON.stringify(row));
    }
    const point = await page.evaluate(`(() => {
      const button=document.querySelector('[data-infra-select="network"]');
      if(innerWidth<900) button.scrollIntoView({behavior:'instant',block:'center'});
      const r=button.getBoundingClientRect();
      return {x:r.x+r.width/2,y:r.y+r.height/2};
    })()`);
    if (mobile) {
      await page.call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
      await page.call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    } else {
      await page.evaluate('document.querySelector(\'[data-infra-select="network"]\').focus()');
      await page.call('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13,text:'\r',unmodifiedText:'\r'});
      await page.call('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
    }
    assert.equal(await page.evaluate('document.querySelector(".infra-art").dataset.infraSelected'),'network');
    measurements.push({...row,travel,selection:'network'});
    if (width === 1366 || mobile) {
      const shot = await page.call('Page.captureScreenshot',{format:'webp',quality:91});
      await writeFile(join(output,'vps-'+width+'-interactivo.webp'),Buffer.from(shot.data,'base64'));
    }
  }
  console.log(measurements.map(({width,height,position,figure,travel})=>({width,height,position,bottom:Math.round(figure.bottom),travel:Math.round(travel)})));
} finally {
  await writeFile(join(output,'vps-geometria.json'),JSON.stringify(measurements,null,2)+'\n');
  await c.close();
}
