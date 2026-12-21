const assert = require('node:assert/strict');
const offline = require('./offline.cjs');

offline(async ({newPage,url}) => {
  const page = await newPage({viewport:{width:320,height:620}});
  await page.goto(url);
  const start = page.getByRole('button',{name:'Quiz',exact:true});
  const quiz = page.getByRole('dialog',{name:'USA Quiz'});
  const choices = quiz.getByRole('group',{name:'Answer choices'}).getByRole('button');
  await start.press('Enter');
  assert.ok(await quiz.getByText('Question 1 of 10').isVisible());
  assert.equal(new Set(await choices.allTextContents()).size,4);
  await page.keyboard.press('Escape');
  await quiz.waitFor({state:'hidden'});
  assert.ok(await start.evaluate(el=>el===document.activeElement));

  const profiles = Object.values(require('../data/states.json'));
  const outlines = await page.locator('#land path').evaluateAll(paths =>
    Object.fromEntries(paths.map(p=>[p.getAttribute('d'),p.getAttribute('aria-label')])));
  const action = name => quiz.getByRole('button',{name});
  async function round(points) {
    const types = new Set();
    const district = profiles.find(p=>p.id==='DC').name;
    let districtAnswer = false, districtDistractor = false;
    for (let n=1;n<=10;n++) {
      assert.ok(await quiz.getByText('Question '+n+' of 10').isVisible());
      const prompt = await quiz.getByRole('heading').innerText();
      const options = await choices.allTextContents();
      assert.equal(new Set(options).size,4);
      let answer;
      if (prompt.includes('outline')) {
        types.add('outline');
        const outline = quiz.getByRole('img',{name:/outline/i});
        assert.ok(await outline.isVisible());
        answer = outlines[await outline.locator('path').getAttribute('d')];
      } else if (prompt.includes('national capital')) {
        types.add('capital');
        answer = district;
      } else if (prompt.includes('capital')) {
        types.add('capital');
        answer = profiles.find(p=>p.cities.some(c=>c.capital && prompt.endsWith(c.name+'?')))?.name;
      } else {
        types.add('specialty');
        const matches = profiles.filter(p=>p.specialties.filter(s=>prompt.includes(s)).length>=2);
        assert.equal(matches.length,1,prompt);
        answer = matches[0].name;
      }
      assert.ok(options.includes(answer),prompt);
      if (answer===district) {
        assert.doesNotMatch(prompt,/which state/i);
        districtAnswer = true;
      } else if (options.includes(district)) districtDistractor = true;
      assert.ok(await choices.evaluateAll(items=>items.every(b=>b.offsetHeight>=44)));
      const correct = n<=points;
      await choices.nth(options.findIndex(name=>(name===answer)===correct)).click();
      assert.ok(await quiz.getByText((correct?'Correct! ':'Not quite! ')+answer.replace(/\.?$/,'.'),{exact:true}).isVisible());
      assert.ok(await quiz.getByRole('img',{name:'Pip the eagle'}).isVisible());
      assert.ok(await quiz.getByText(correct?/High five/:/Try again/).isVisible());
      assert.ok(await choices.evaluateAll(items=>items.every(b=>b.disabled)));
      assert.ok(await quiz.evaluate(el=>el.scrollWidth<=el.clientWidth && el.scrollHeight<=el.clientHeight));
      await action(n===10?'See score':'Next question').click();
    }
    assert.equal(types.size,3);
    assert.ok(await quiz.getByText('Score: '+points+' / 10').isVisible());
    return {districtAnswer,districtDistractor};
  }
  await page.evaluate(()=> {
    let seed = 38; // Includes D.C. as the national capital and as a distractor.
    Math.random = () => (seed = seed*16807%2147483647)/2147483647;
  });
  await start.click();
  assert.deepEqual(await round(7),{districtAnswer:true,districtDistractor:true});
  assert.ok(await quiz.getByText('Best: 7 / 10').isVisible());
  await page.reload();
  await start.click();
  await round(0);
  assert.ok(await quiz.getByText('Best: 7 / 10').isVisible());
  await action('Play again').click();
  assert.ok(await quiz.getByText('Question 1 of 10').isVisible());
  await action('Close quiz').click();
  await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('Unavailable')}}));
  await page.reload();
  await start.press('Space');
  await page.keyboard.press('Tab');
  assert.ok(await choices.first().evaluate(el=>el===document.activeElement));
  await round(10);
  assert.ok(await quiz.getByText('Best: 10 / 10').isVisible());
});
