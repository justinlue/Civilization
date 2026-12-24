const assert = require('node:assert/strict');
const offline = require('./offline.cjs');

const EXCLUDED_CAPITALS = new Set([
  'BE-VAN', 'BE-BRU', 'NL-GR', 'BE-WLG', 'GB-LND', 'LU', 'MC', 'BE-WNA', 'NL-UT',
]);

const GENERIC_PLACE_TOKENS = new Set([
  'north', 'northern', 'south', 'southern', 'east', 'eastern', 'west', 'western',
  'est', 'grand', 'centre', 'nouvelle', 'hauts', 'pays', 'val', 'ile',
  'of', 'and', 'the', 'de', 'du', 'la', 'le', 'les',
  'england', 'france', 'belgium', 'netherlands',
]);

function foldText(text) {
  return text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
}

function basePlaceName(name) {
  return name.split(' (', 1)[0].trim();
}

function distinctiveTokens(name) {
  const tokens = basePlaceName(name).match(/[\p{L}]+/gu) || [];
  return tokens
    .map(raw => ({ raw, folded: foldText(raw) }))
    .filter(t => t.folded.length >= 3 && !GENERIC_PLACE_TOKENS.has(t.folded));
}

function classifyClue(promptText) {
  if (/outline/i.test(promptText)) return 'outline';
  if (/\bmain city\b/i.test(promptText)) return 'main';
  if (/\bcapital\b/i.test(promptText)) return 'capital';
  return 'specialty';
}

function matchClueDestinations(clueType, promptText, dests) {
  if (clueType === 'main') {
    return dests.filter(d => d.cities.some(c => c.mainCity && promptText.endsWith(c.name + '?')));
  }
  if (clueType === 'capital') {
    return dests.filter(d => d.cities.some(c => c.capital && promptText.endsWith(c.name + '?')));
  }
  return dests.filter(d => d.specialties.filter(s => promptText.includes(s)).length >= 2);
}

function assertClueDoesNotLeakAnswer(prompt, answerName) {
  const foldedPrompt = foldText(prompt);
  const foldedBase = foldText(basePlaceName(answerName));
  assert.ok(!foldedPrompt.includes(foldedBase),
    `Clue "${prompt}" must not contain answer name "${answerName}"`);
  for (const { raw, folded } of distinctiveTokens(answerName)) {
    const re = new RegExp(`(?<![\\p{L}\\p{N}_])${folded.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}_])`, 'u');
    assert.ok(!re.test(foldedPrompt),
      `Clue "${prompt}" leaks distinctive token "${raw}" from "${answerName}"`);
  }
}

offline(async ({ newPage, url }) => {
  const destinations = Object.values(require('../data/destinations.json'));
  const byName = new Map(destinations.map(d => [d.name, d]));

  // Slice 1: Quiz button sits in #hud before #mute, opens accessible <dialog id="quiz">
  // with Question 1 of 10 and 4 distinct Destination choices, isolates map shortcuts,
  // and Escape closes returning focus to Quiz trigger.
  const page = await newPage({ viewport: { width: 320, height: 620 } });
  await page.addInitScript(() => {
    window.quizAnswers = [];
    window.notes = [];
    window.addEventListener('tour:answer', e => window.quizAnswers.push(e.detail));
    const origStart = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...args) {
      window.notes.push(this.frequency.value);
      return origStart.apply(this, args);
    };
  });
  await page.goto(url);

  const start = page.getByRole('button', { name: 'Quiz', exact: true });
  const quiz = page.getByRole('dialog', { name: 'Western Europe Quiz' });
  const choices = quiz.getByRole('group', { name: 'Answer choices' }).getByRole('button');
  const action = name => quiz.getByRole('button', { name, exact: true });

  assert.ok(await start.isVisible(), 'Expected Quiz trigger button to be visible in #hud');
  const hudOrder = await page.evaluate(() => {
    const hud = document.getElementById('hud');
    const kids = [...hud.children];
    const rally = document.getElementById('rally');
    const quizBtn = document.getElementById('start-quiz');
    const mute = document.getElementById('mute');
    return {
      inHud: quizBtn?.parentElement === hud,
      afterRally: kids.indexOf(quizBtn) > kids.indexOf(rally),
      beforeMute: kids.indexOf(quizBtn) < kids.indexOf(mute),
      userSelect: quizBtn ? getComputedStyle(quizBtn).userSelect : '',
    };
  });
  assert.ok(hudOrder.inHud && hudOrder.afterRally && hudOrder.beforeMute,
    `Expected #start-quiz in #hud between #rally and #mute, got ${JSON.stringify(hudOrder)}`);
  assert.equal(hudOrder.userSelect, 'none', 'Quiz trigger button must not be text-selectable');

  await start.press('Enter');
  assert.ok(await quiz.isVisible(), 'Expected Western Europe Quiz dialog to open');
  assert.ok(await quiz.getByText('Question 1 of 10', { exact: true }).isVisible());
  const firstOptions = await choices.allTextContents();
  assert.equal(firstOptions.length, 4, 'Expected 4 choice buttons');
  assert.equal(new Set(firstOptions).size, 4, 'Expected 4 distinct Destination choices');

  const scaleBefore = await page.evaluate(() => tour.scale);
  await page.keyboard.press('+');
  assert.equal(await page.evaluate(() => tour.scale), scaleBefore,
    'Map keyboard shortcuts must not fire while Quiz dialog is open');

  await page.keyboard.press('Escape');
  await quiz.waitFor({ state: 'hidden' });
  assert.ok(await start.evaluate(el => el === document.activeElement),
    'Closing Quiz with Escape must return focus to Quiz trigger button');

  // Slice 2: Complete 10-question round with all 3 clue types, instant feedback,
  // exactly one tour:answer event per answer triggering Tilly's reactions & sounds,
  // and final score summary with Play again.
  const outlines = await page.locator('#land path.state').evaluateAll(paths =>
    Object.fromEntries(paths.map(p => [p.getAttribute('d'), p.getAttribute('aria-label')]))
  );

  async function playRound(points) {
    const types = new Set();
    const seenTargets = new Set();
    for (let n = 1; n <= 10; n++) {
      assert.ok(await quiz.getByText(`Question ${n} of 10`, { exact: true }).isVisible());
      const prompt = await quiz.getByRole('heading').innerText();
      const options = await choices.allTextContents();
      assert.equal(options.length, 4, 'Expected 4 choices');
      assert.equal(new Set(options).size, 4, 'Expected 4 distinct choices');
      for (const opt of options) {
        assert.ok(byName.has(opt), `Choice "${opt}" must match an exact Destination name from destinations.json`);
      }

      let answer;
      const clueType = classifyClue(prompt);
      if (clueType === 'outline') {
        types.add('outline');
        const outlineSvg = quiz.getByRole('img', { name: /outline/i });
        assert.ok(await outlineSvg.isVisible(), 'Outline SVG must be visible for outline clues');
        const outlineMeta = await outlineSvg.evaluate(svg => {
          const p = svg.querySelector('path');
          const vb = (svg.getAttribute('viewBox') || '').split(/\s+/).map(Number);
          return {
            d: p?.getAttribute('d') || '',
            fillRule: p ? getComputedStyle(p).fillRule : '',
            fillRuleAttr: p?.getAttribute('fill-rule') || '',
            vb,
          };
        });
        assert.equal(outlineMeta.fillRule, 'evenodd', 'Outline path must use fill-rule: evenodd');
        assert.equal(outlineMeta.vb.length, 4, 'Outline SVG must have a 4-number viewBox');
        assert.ok(outlineMeta.vb[2] > 0 && outlineMeta.vb[3] > 0, `Outline viewBox must be positive: ${outlineMeta.vb}`);
        answer = outlines[outlineMeta.d];
        assert.ok(answer, 'Outline path d must match a Destination in #land');
      } else if (clueType === 'main') {
        types.add('city');
        assert.doesNotMatch(prompt, /\bcapital\b/i, `Main-city prompt must never say "capital": ${prompt}`);
        const matches = matchClueDestinations(clueType, prompt, destinations);
        assert.equal(matches.length, 1, `Main-city clue must match exactly one Destination: ${prompt}`);
        answer = matches[0].name;
      } else if (clueType === 'capital') {
        types.add('city');
        const matches = matchClueDestinations(clueType, prompt, destinations);
        assert.equal(matches.length, 1, `Capital clue must match exactly one Destination: ${prompt}`);
        assert.ok(!EXCLUDED_CAPITALS.has(matches[0].id),
          `Excluded Destination ${matches[0].id} (${matches[0].name}) must never receive a Capital clue`);
        answer = matches[0].name;
      } else {
        types.add('specialty');
        const matches = matchClueDestinations(clueType, prompt, destinations);
        assert.equal(matches.length, 1, `Specialty clue must fit exactly one Destination: ${prompt}`);
        answer = matches[0].name;
      }

      assertClueDoesNotLeakAnswer(prompt, answer);
      assert.ok(options.includes(answer), `Answer "${answer}" missing from choices for prompt: ${prompt}`);
      assert.ok(!seenTargets.has(answer), `Duplicate target Destination "${answer}" in the same round`);
      seenTargets.add(answer);
      assert.ok(await choices.evaluateAll(items => items.every(b => b.offsetHeight >= 44)),
        'Choice buttons must be at least 44px tall');

      const correct = n <= points;
      await page.evaluate(() => { window.quizAnswers.length = 0; window.notes.length = 0; });
      const pickIdx = options.findIndex(name => (name === answer) === correct);
      await choices.nth(pickIdx).click();

      // Instant feedback: status text, visual classes, disabled choices
      const expectedStatus = `${correct ? 'Correct!' : 'Not quite!'} ${answer}.`;
      assert.ok(await quiz.locator('#result[role="status"]').getByText(expectedStatus, { exact: true }).isVisible());
      assert.ok(await choices.evaluateAll(items => items.every(b => b.disabled)),
        'All choice buttons must be disabled after answering');
      const choiceClasses = await choices.evaluateAll(items => items.map(b => ({ text: b.textContent, cls: b.className })));
      assert.ok(choiceClasses.find(c => c.text === answer).cls.includes('right'), 'Correct choice must get .right');
      if (!correct) {
        assert.ok(choiceClasses[pickIdx].cls.includes('wrong'), 'Wrong clicked choice must get .wrong');
      }

      // Exactly one tour:answer event with {correct} + Tilly reaction & sound
      const emitted = await page.evaluate(() => window.quizAnswers.slice());
      assert.deepEqual(emitted, [{ correct }], 'Expected exactly one tour:answer event per submitted answer');
      assert.ok(await quiz.getByRole('img', { name: 'Tilly the fox' }).isVisible(),
        'Tilly must appear inside Quiz dialog after answering');
      assert.ok(await quiz.getByText(correct ? /Correct! Brilliant!/ : /So close! Try again\./).isVisible());
      const mascotMood = await quiz.locator('#mascot').getAttribute('data-mood');
      assert.equal(mascotMood, correct ? 'correct' : 'wrong');
      const played = await page.evaluate(() => window.notes.slice());
      assert.deepEqual(played, correct ? [659, 988] : [330, 220],
        `Expected Tilly ${correct ? 'right' : 'wrong'} tune, got ${JSON.stringify(played)}`);

      // Dialog must fit 320x620 viewport without overflow
      const fits = await quiz.evaluate(el => ({
        sw: el.scrollWidth, cw: el.clientWidth, sh: el.scrollHeight, ch: el.clientHeight,
      }));
      assert.ok(fits.sw <= fits.cw && fits.sh <= fits.ch,
        `Quiz dialog overflowed on question ${n}: ${JSON.stringify(fits)}`);

      await action(n === 10 ? 'See score' : 'Next question').click();
    }

    assert.equal(types.size, 3, `Expected all 3 clue types in round, got ${[...types]}`);
    assert.ok(await quiz.getByText('Round complete', { exact: true }).isVisible());
    assert.ok(await quiz.getByText(`Score: ${points} / 10`, { exact: true }).isVisible());
  }

  await start.click();
  await playRound(7);
  // Slice 3: Best score persists under western-europe-tour.bestScore, keeps higher score on lower replay,
  // works in memory when localStorage throws SecurityError, leaves Stamps untouched, and has selectable text.
  assert.ok(await quiz.getByText('Best: 7 / 10', { exact: true }).isVisible(),
    'Expected Best: 7 / 10 on score summary');
  const savedStorage = await page.evaluate(() => ({
    bestScore: localStorage.getItem('western-europe-tour.bestScore'),
    legacyKey: localStorage.getItem('usa-tour.best'),
    stamps: localStorage.getItem('western-europe-tour.stamps'),
    stampCount: document.getElementById('stamp-count')?.textContent,
    selectedCount: document.querySelectorAll('.state[aria-pressed="true"]').length,
  }));
  assert.equal(savedStorage.bestScore, '7', 'Best score must be saved under western-europe-tour.bestScore');
  assert.equal(savedStorage.legacyKey, null, 'Must never write to usa-tour.best');
  assert.equal(savedStorage.stamps, null, 'Quiz must not write to western-europe-tour.stamps');
  assert.equal(savedStorage.stampCount, '0 / 54', 'Quiz must not modify Stamp rally progress');
  assert.equal(savedStorage.selectedCount, 0, 'Quiz must not select any map Destination');

  // Verify summary text is selectable & copyable via Selection API (excluding buttons)
  const summarySelection = await page.evaluate(() => {
    const promptEl = document.getElementById('prompt');
    const resultEl = document.getElementById('result');
    const advanceBtn = document.getElementById('advance');
    const sel = window.getSelection();
    const pick = el => {
      const r = document.createRange();
      r.selectNodeContents(el);
      sel.removeAllRanges();
      sel.addRange(r);
      const t = sel.toString();
      sel.removeAllRanges();
      return t;
    };
    return {
      promptStyle: getComputedStyle(promptEl).userSelect,
      resultStyle: getComputedStyle(resultEl).userSelect,
      buttonStyle: getComputedStyle(advanceBtn).userSelect,
      promptText: pick(promptEl),
      resultText: pick(resultEl),
    };
  });
  assert.equal(summarySelection.promptStyle, 'text', 'Quiz prompt/score text must be selectable');
  assert.equal(summarySelection.resultStyle, 'text', 'Quiz feedback/best-score text must be selectable');
  assert.equal(summarySelection.buttonStyle, 'none', 'Quiz buttons must remain non-selectable');
  assert.equal(summarySelection.promptText, 'Score: 7 / 10');
  assert.equal(summarySelection.resultText, 'Best: 7 / 10');

  // Reload preserves Best score, and a lower replay (0 / 10) keeps Best: 7 / 10
  await page.reload();
  await start.click();
  await playRound(0);
  assert.ok(await quiz.getByText('Best: 7 / 10', { exact: true }).isVisible(),
    'Lower replay must keep the higher Best score');
  assert.equal(await page.evaluate(() => localStorage.getItem('western-europe-tour.bestScore')), '7');

  await action('Play again').click();
  assert.ok(await quiz.getByText('Question 1 of 10', { exact: true }).isVisible());

  // Verify prompt & feedback text is selectable during active question (and SVG outline is non-selectable)
  const questionSelectability = await page.evaluate(() => {
    const promptEl = document.getElementById('prompt');
    const countEl = document.getElementById('question-count');
    const outlineEl = document.getElementById('outline');
    const firstChoice = document.querySelector('#choices button');
    const range = document.createRange();
    range.selectNodeContents(promptEl);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    const copied = sel.toString();
    sel.removeAllRanges();
    return {
      copied,
      promptText: promptEl.textContent,
      countUserSelect: getComputedStyle(countEl).userSelect,
      outlineUserSelect: getComputedStyle(outlineEl).userSelect,
      choiceUserSelect: getComputedStyle(firstChoice).userSelect,
    };
  });
  assert.equal(questionSelectability.copied, questionSelectability.promptText,
    'Active quiz prompt text must be selectable and copyable');
  assert.equal(questionSelectability.countUserSelect, 'text');
  assert.equal(questionSelectability.outlineUserSelect, 'none', 'Decorative outline SVG must be non-selectable');
  assert.equal(questionSelectability.choiceUserSelect, 'none', 'Choice buttons must be non-selectable');

  await action('Close quiz').click();
  await quiz.waitFor({ state: 'hidden' });
  const mascotBackInHud = await page.evaluate(() => {
    const hud = document.getElementById('hud');
    const kids = [...hud.children];
    return kids.indexOf(document.getElementById('mascot')) !== -1 &&
      kids.indexOf(document.getElementById('mascot')) < kids.indexOf(document.getElementById('rally'));
  });
  assert.ok(mascotBackInHud, 'Closing Quiz must return #mascot into #hud before #rally');

  // Storage-unavailable mode (SecurityError): Space opens quiz, Tab focuses first choice,
  // and 10 / 10 updates in-memory Best score cleanly without errors.
  const memPage = await newPage({ viewport: { width: 320, height: 620 } });
  await memPage.addInitScript(() => {
    window.quizAnswers = [];
    window.addEventListener('tour:answer', e => window.quizAnswers.push(e.detail));
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get() { throw new DOMException('The operation is insecure.', 'SecurityError'); },
    });
  });
  await memPage.goto(url);
  const memStart = memPage.getByRole('button', { name: 'Quiz', exact: true });
  const memQuiz = memPage.getByRole('dialog', { name: 'Western Europe Quiz' });
  const memChoices = memQuiz.getByRole('group', { name: 'Answer choices' }).getByRole('button');
  await memStart.press('Space');
  await memPage.keyboard.press('Tab');
  assert.ok(await memChoices.first().evaluate(el => el === document.activeElement),
    'Tab from quiz prompt must focus first answer choice');

  const memOutlines = await memPage.locator('#land path.state').evaluateAll(paths =>
    Object.fromEntries(paths.map(p => [p.getAttribute('d'), p.getAttribute('aria-label')]))
  );
  for (let n = 1; n <= 10; n++) {
    const prompt = await memQuiz.getByRole('heading').innerText();
    const options = await memChoices.allTextContents();
    const clueType = classifyClue(prompt);
    const answer = clueType === 'outline'
      ? memOutlines[await memQuiz.locator('#outline path').getAttribute('d')]
      : matchClueDestinations(clueType, prompt, destinations)[0].name;
    await memChoices.nth(options.indexOf(answer)).click();
    await memQuiz.getByRole('button', { name: n === 10 ? 'See score' : 'Next question', exact: true }).click();
  }
  assert.ok(await memQuiz.getByText('Score: 10 / 10', { exact: true }).isVisible());
  assert.ok(await memQuiz.getByText('Best: 10 / 10', { exact: true }).isVisible(),
    'In-memory Best score must update to 10 / 10 when localStorage throws');
  await memPage.close();

  // Slice 4: Exhaustive programmatic & multi-round verification through the real Quiz UI:
  // - All 33 eligible Capitals receive "capital" wording; all 12 Main cities receive "main city"
  //   wording and NEVER "capital"; none of the 9 self-naming Capitals EVER receives a Capital clue.
  // - Zero clue leaks (answer name or distinctive tokens) across every generated question and every
  //   Destination specialty pair; every specialty clue matches strictly 1 Destination.
  // - BE-VBR (Brussels enclave hole), MC (Monaco), GB-SCT, NL-ZE, FR-COR render cleanly in #outline
  //   with fill-rule: evenodd and valid positive viewBox.
  // - Country-qualified names (both Limburgs and Belgian Luxembourg) appear cleanly as choices.
  const expectedMainIds = destinations
    .filter(d => d.cities.some(c => c.mainCity))
    .map(d => d.id);
  const expectedCapitalIds = destinations
    .filter(d => d.cities.some(c => c.capital) && !EXCLUDED_CAPITALS.has(d.id))
    .map(d => d.id);
  assert.equal(expectedMainIds.length, 12, 'Expected 12 Main-city Destinations');
  assert.equal(expectedCapitalIds.length, 33, 'Expected 33 eligible Capital Destinations');

  // Static exhaustive verification across all 54 Destinations' specialties
  for (const dest of destinations) {
    assert.ok(dest.specialties.length >= 2, `${dest.id} must have at least 2 specialties`);
    for (let i = 0; i < dest.specialties.length; i++) {
      for (let j = i + 1; j < dest.specialties.length; j++) {
        const a = dest.specialties[i];
        const b = dest.specialties[j];
        const clue = `Which destination lists both specialties in its profile? ${a} and ${b}`;
        assertClueDoesNotLeakAnswer(clue, dest.name);
        const matches = destinations.filter(d =>
          d.specialties.filter(s => clue.includes(s)).length >= 2
        );
        assert.deepEqual(matches.map(m => m.id), [dest.id],
          `Specialty pair (${a}, ${b}) must match strictly ${dest.id}`);
      }
    }
  }

  // Multi-round live-UI sweep driven deterministically until every eligible city clue,
  // all 9 excluded Destinations (as non-city answers + distractors), key outlines, and
  // Country-qualified names have been exercised in the rendered Quiz dialog.
  const auditPage = await newPage({ viewport: { width: 1280, height: 800 } });
  await auditPage.goto(url);
  await auditPage.addScriptTag({ content: `${classifyClue}\n${matchClueDestinations}` });
  const sweep = await auditPage.evaluate(({ excludedList, targetOutlines, qualifiedNames }) => {
    let seed = 42;
    Math.random = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const excluded = new Set(excludedList);
    const dests = Object.values(profiles);
    const byName = new Map(dests.map(d => [d.name, d]));
    const landPaths = new Map(
      [...document.querySelectorAll('#land path.state')].map(p => [p.getAttribute('d'), p.dataset.id])
    );

    const seenCapitals = new Set();
    const seenMains = new Set();
    const seenOutlines = new Set();
    const seenExcludedNonCity = new Set();
    const seenExcludedDistractors = new Set();
    const seenQualified = new Set();
    const outlineChecks = {};
    const prompts = [];
    const errors = [];

    const startBtn = document.getElementById('start-quiz');
    const quizEl = document.getElementById('quiz');
    const promptEl = document.getElementById('prompt');
    const outlineSvg = document.getElementById('outline');
    const outlinePath = outlineSvg.querySelector('path');
    const choicesEl = document.getElementById('choices');
    const advanceBtn = document.getElementById('advance');

    startBtn.click();
    let rounds = 0;
    const maxRounds = 200;
    const needDone = () =>
      seenCapitals.size === 33 &&
      seenMains.size === 12 &&
      targetOutlines.every(id => seenOutlines.has(id)) &&
      excludedList.every(id => seenExcludedNonCity.has(id) && seenExcludedDistractors.has(id)) &&
      qualifiedNames.every(name => seenQualified.has(name));

    while (rounds < maxRounds && !needDone()) {
      rounds++;
      const roundKinds = new Set();
      const roundTargets = new Set();
      for (let q = 1; q <= 10; q++) {
        const promptText = promptEl.textContent;
        const buttons = [...choicesEl.querySelectorAll('button')];
        const options = buttons.map(b => b.textContent);
        if (options.length !== 4 || new Set(options).size !== 4) {
          errors.push(`Round ${rounds} Q${q}: expected 4 distinct choices, got ${options.join(', ')}`);
        }
        for (const opt of options) {
          if (qualifiedNames.includes(opt)) seenQualified.add(opt);
        }

        let answerDest = null;
        let kind = '';
        const clueType = classifyClue(promptText);
        if (clueType === 'outline') {
          kind = 'outline';
          const dAttr = outlinePath.getAttribute('d') || '';
          const id = landPaths.get(dAttr);
          answerDest = id ? profiles[id] : null;
          if (!answerDest) {
            errors.push(`Round ${rounds} Q${q}: outline path did not match any #land Destination`);
          } else {
            seenOutlines.add(answerDest.id);
            if (targetOutlines.includes(answerDest.id) && !outlineChecks[answerDest.id]) {
              const vb = (outlineSvg.getAttribute('viewBox') || '').split(/\s+/).map(Number);
              outlineChecks[answerDest.id] = {
                fillRule: getComputedStyle(outlinePath).fillRule,
                fillRuleAttr: outlinePath.getAttribute('fill-rule'),
                subpaths: (dAttr.match(/M/g) || []).length,
                vbValid: vb.length === 4 && vb.every(Number.isFinite) && vb[2] > 0 && vb[3] > 0,
              };
            }
          }
        } else if (clueType === 'main') {
          kind = 'city';
          if (/\bcapital\b/i.test(promptText)) {
            errors.push(`Round ${rounds} Q${q}: main-city prompt mentioned "capital": ${promptText}`);
          }
          const matches = matchClueDestinations(clueType, promptText, dests);
          if (matches.length !== 1) {
            errors.push(`Round ${rounds} Q${q}: main-city prompt matched ${matches.length} destinations: ${promptText}`);
          } else {
            answerDest = matches[0];
            seenMains.add(answerDest.id);
          }
        } else if (clueType === 'capital') {
          kind = 'city';
          const matches = matchClueDestinations(clueType, promptText, dests);
          if (matches.length !== 1) {
            errors.push(`Round ${rounds} Q${q}: capital prompt matched ${matches.length} destinations: ${promptText}`);
          } else {
            answerDest = matches[0];
            if (excluded.has(answerDest.id)) {
              errors.push(`Round ${rounds} Q${q}: excluded Destination ${answerDest.id} received Capital clue!`);
            }
            seenCapitals.add(answerDest.id);
          }
        } else {
          kind = 'specialty';
          const matches = matchClueDestinations(clueType, promptText, dests);
          if (matches.length !== 1) {
            errors.push(`Round ${rounds} Q${q}: specialty prompt matched ${matches.length} destinations: ${promptText}`);
          } else {
            answerDest = matches[0];
          }
        }

        roundKinds.add(kind);
        if (answerDest) {
          if (roundTargets.has(answerDest.id)) {
            errors.push(`Round ${rounds} Q${q}: duplicate target ${answerDest.id}`);
          }
          roundTargets.add(answerDest.id);
          if (!options.includes(answerDest.name)) {
            errors.push(`Round ${rounds} Q${q}: answer ${answerDest.name} missing from options`);
          }
          if (excluded.has(answerDest.id) && kind !== 'city') {
            seenExcludedNonCity.add(answerDest.id);
          }
          for (const opt of options) {
            const d = byName.get(opt);
            if (d && excluded.has(d.id) && d.id !== answerDest.id) {
              seenExcludedDistractors.add(d.id);
            }
          }
          prompts.push({ prompt: promptText, answer: answerDest.name });
        }

        buttons[0].click();
        advanceBtn.click();
      }
      if (roundKinds.size !== 3) {
        errors.push(`Round ${rounds}: expected all 3 clue types, got ${[...roundKinds].join(',')}`);
      }
      advanceBtn.click(); // Play again
    }
    quizEl.close();
    return {
      rounds,
      errors,
      seenCapitals: [...seenCapitals].sort(),
      seenMains: [...seenMains].sort(),
      seenExcludedNonCity: [...seenExcludedNonCity].sort(),
      seenExcludedDistractors: [...seenExcludedDistractors].sort(),
      seenQualified: [...seenQualified].sort(),
      outlineChecks,
      prompts,
    };
  }, {
    excludedList: [...EXCLUDED_CAPITALS],
    targetOutlines: ['BE-VBR', 'MC', 'GB-SCT', 'NL-ZE', 'FR-COR'],
    qualifiedNames: ['Limburg (Netherlands)', 'Limburg (Belgium)', 'Luxembourg (Belgium)'],
  });

  assert.deepEqual(sweep.errors, [], `Multi-round sweep reported errors:\n${sweep.errors.join('\n')}`);
  assert.deepEqual(sweep.seenMains, expectedMainIds.slice().sort(),
    'All 12 Main-city Destinations must be asked with "main city" wording');
  assert.deepEqual(sweep.seenCapitals, expectedCapitalIds.slice().sort(),
    'All 33 eligible Capital Destinations must be asked with "capital" wording');
  assert.deepEqual(sweep.seenExcludedNonCity, [...EXCLUDED_CAPITALS].sort(),
    'All 9 self-naming Capitals must still appear as outline/specialty targets');
  assert.deepEqual(sweep.seenExcludedDistractors, [...EXCLUDED_CAPITALS].sort(),
    'All 9 self-naming Capitals must still appear as distractors');
  assert.deepEqual(sweep.seenQualified, ['Limburg (Belgium)', 'Limburg (Netherlands)', 'Luxembourg (Belgium)'],
    'Country-qualified names must appear verbatim as Quiz choices');

  // Verify special outline geometry checks (especially BE-VBR Brussels enclave hole + MC + multi-island)
  assert.equal(sweep.outlineChecks['BE-VBR']?.fillRule, 'evenodd', 'BE-VBR outline must render with fill-rule: evenodd');
  assert.equal(sweep.outlineChecks['BE-VBR']?.fillRuleAttr, 'evenodd', 'BE-VBR outline path must carry fill-rule="evenodd"');
  assert.ok(sweep.outlineChecks['BE-VBR']?.subpaths >= 2,
    `BE-VBR outline must preserve Brussels enclave hole (>=2 subpaths), got ${sweep.outlineChecks['BE-VBR']?.subpaths}`);
  for (const id of ['BE-VBR', 'MC', 'GB-SCT', 'NL-ZE', 'FR-COR']) {
    assert.ok(sweep.outlineChecks[id]?.vbValid, `Outline for ${id} must have a valid positive viewBox`);
    assert.equal(sweep.outlineChecks[id]?.fillRule, 'evenodd', `Outline for ${id} must use evenodd`);
  }
  assert.ok(sweep.outlineChecks['GB-SCT'].subpaths >= 10, 'GB-SCT outline must include multiple islands');
  assert.ok(sweep.outlineChecks['NL-ZE'].subpaths >= 2, 'NL-ZE outline must include multiple islands');

  // Verify zero answer-name / distinctive-token leaks across every single UI prompt in the sweep
  for (const { prompt, answer } of sweep.prompts) {
    assertClueDoesNotLeakAnswer(prompt, answer);
  }
  await auditPage.close();

  console.log(
    `Quiz suite OK: 10-question rounds, all 3 clue types, ${sweep.rounds} audit rounds (${sweep.prompts.length} questions), ` +
    '9 Capital exclusions, 12 Main cities, evenodd outlines, Tilly reactions, Best score persistence & storage fallback passed.'
  );
});
