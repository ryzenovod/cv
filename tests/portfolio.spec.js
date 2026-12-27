const { test, expect } = require('@playwright/test');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');

const portfolio = pathToFileURL(resolve('index.html')).href;
const sizes = [[320, 700], [390, 844], [430, 932], [768, 1024],
  [1024, 768], [1440, 900], [1920, 1080]];

async function atSection(page, id) {
  await expect(page.locator('body')).toHaveAttribute('data-page', id);
  await expect(page.locator('#' + id)).toBeInViewport({ ratio: 0.9 });
  if (['lis', 'geo', 'study'].includes(id)) {
    await expect(page.locator('.pin[aria-current]:not([aria-current="false"])'))
      .toHaveAttribute('href', '#' + id);
  }
}

test.describe('Портфолио @webkit-responsive', () => {

  for (const [width, height] of sizes) {
    test('Прокрутка и границы экрана ' + width, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto(portfolio);
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator('h1')).toHaveText('Егор Белоусов');
      await expect(page.locator('.motion')).toHaveCount(0);
      await expect(page.locator('.scroll-train')).toBeVisible();
      await expect(page.locator('time, a[href*=".pdf" i]')).toHaveCount(0);
      await expect(page.locator('#home')).not.toContainText('3,24');

      for (const id of ['home', 'lis', 'geo', 'study', 'contact']) {
        await page.locator('#' + id).evaluate(el => el.scrollIntoView({ behavior: 'instant' }));
        await atSection(page, id);
        const bounds=await page.evaluate(()=>{
          const cab=document.querySelector('.scroll-train-cab').getBoundingClientRect();
          const nose=parseFloat(getComputedStyle(document.getElementById('scroll-progress')).getPropertyValue('--nose'));
          const progress=scrollY/(document.documentElement.scrollHeight-innerHeight);
          return {
            error:Math.abs(cab.right-nose-progress*(innerWidth-nose)),
            above:cab.bottom<=document.querySelector('header').getBoundingClientRect().top,
            gap:cab.left-document.querySelector('.scroll-train-cars').getBoundingClientRect().right
          };
        });
        expect(bounds.error).toBeLessThan(1.1);
        expect(bounds.above).toBeTruthy();
        expect(Math.abs(bounds.gap)).toBeLessThan(1);
        // Проверяем содержимое отдельно, так как overflow-x:clip скрывает ошибку.
        const clipped = await page.locator('#' + id).evaluate(section => {
          const elements = section.querySelectorAll('h1, h2, p, a, button');
          return [...elements].filter(el => {
            const box = el.getBoundingClientRect();
            return box.left < -1 || box.right > window.innerWidth + 1;
          }).map(el => el.textContent.trim());
        });
        expect(clipped, id).toEqual([]);
      }
    });
  }

  test('При наведении заливка остаётся только у текущей станции', async ({ page }) => {
    await page.goto(portfolio + '#study');
    for (const [current, next] of [['study', 'geo'], ['geo', 'lis'], ['lis', 'study']]) {
      await atSection(page, current);
      const selected = page.locator('.pin[aria-current] span');
      const label = page.locator('.pin[href="#' + next + '"] span');
      const fill = await selected.evaluate(el => getComputedStyle(el).backgroundColor);
      await label.hover();
      await expect(selected).toHaveCSS('background-color', fill);
      await expect(label).not.toHaveCSS('background-color', fill);
      await expect(label).toHaveCSS('border-top-color', fill);
      await label.click();
    }
    await atSection(page, 'study');
  });

  test('В верхнем меню наведение подчёркивает ссылку, сохраняя цвет за текущим разделом', async ({ page }) => {
    await page.goto(portfolio + '#study');
    const active = page.locator('#links a[aria-current]');
    for (const [current, next] of [['study', 'geo'], ['geo', 'lis'], ['lis', 'study']]) {
      await atSection(page, current);
      await expect(active).toHaveAttribute('href', '#' + current);
      const link = page.locator('#links a[href="#' + next + '"]');
      const color = await active.evaluate(el => getComputedStyle(el).color);
      await link.hover();
      await expect(link).toHaveCSS('text-decoration-line', 'underline');
      await expect(link).not.toHaveCSS('color', color);
      await expect(active).toHaveCSS('color', color);
      await link.click();
      await expect(link).toHaveCSS('color', color);
      await expect(link).toHaveCSS('text-decoration-line', 'none');
    }
  });

  test('Станции, стрелки и контакты', async ({ page }) => {
    await page.goto(portfolio);
    await page.locator('#home .start').click();
    await atSection(page, 'lis');
    await expect(page.locator('.pin span')).toHaveText([
      'Лабораторные системы', 'Медгеоаналитика', 'Образование'
    ]);
    await page.locator('.pin.map').click();
    await atSection(page, 'geo');
    await page.locator('.pin.uni').click();
    await atSection(page, 'study');
    await page.locator('#study .steps a').first().click();
    await atSection(page, 'geo');
    await page.locator('#geo .steps a').last().click();
    await atSection(page, 'study');
    await page.locator('#study .steps a').last().click();
    await atSection(page, 'contact');
    for (const href of ['https://t.me/ryzenovod', 'mailto:belousov-carp@mail.ru', 'https://github.com/ryzenovod']) {
      await expect(page.locator('#contact a[href="' + href + '"]')).toBeInViewport();
    }
    await page.locator('#contact .back').click();
    await atSection(page, 'home');
  });

  test('Прямая ссылка открывает нужный пример и переживает обновление', async ({page})=>{
    await page.goto(portfolio+'#lis/reports');
    await expect(page.locator('#reports')).toBeVisible();
    await page.locator('[aria-controls="device"]').click();
    await expect(page).toHaveURL(/#lis\/device$/);
    await page.reload();
    await expect(page.locator('#device')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page).toHaveURL(/#lis$/);
    await atSection(page,'lis');
    await page.goto(portfolio);
    await page.reload();
    await page.locator('#links a[href="#geo"]').click();
    await page.locator('[data-open="demo"]').click();
    await page.locator('[aria-controls="about-map"]').click();
    await page.reload();
    await expect(page.locator('#about-map')).toBeVisible();
  });

  test('Мобильная навигация и образование', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(portfolio);
    const menu = page.locator('.menu');
    await menu.click();
    await expect(menu).toHaveAttribute('aria-expanded', 'true');
    await page.locator('#links a[href="#study"]').click();
    await atSection(page, 'study');
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
    await page.locator('[data-open="bio"]').click();
    await expect(page.locator('#bio')).toBeVisible();
    await page.locator('#bio .close').click();
    await expect(page.locator('#bio')).toBeHidden();
    await atSection(page, 'study');
  });

  test('ЛИС, раскрытие историй и сравнение замеров', async ({ page }) => {
    await page.goto(portfolio);
    await page.locator('#home .start').click();
    await page.locator('[data-open="cases"]').click();
    const dialog = page.locator('#cases');
    await expect(dialog).toBeVisible();
    for (const name of ['device', 'inventory', 'reports', 'transfer']) {
      const button = dialog.locator('[aria-controls="' + name + '"]');
      await button.click();
      await expect(button).toHaveAttribute('aria-pressed', 'true');
      await expect(dialog.locator('article:visible')).toHaveAttribute('id', name);
      if (name === 'reports') {
        await expect(dialog.locator('.measure strong')).toHaveText(['2 мин 19 с', '3,24 с']);
        await dialog.locator('#reports summary').click();
        await expect(dialog.locator('#reports details p')).toBeVisible();
      }
    }
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await atSection(page, 'lis');
  });

  test('Карта считает уникальные случаи и адреса раздельно', async ({ page }) => {
    await page.goto(portfolio);
    await page.locator('#links a[href="#geo"]').click();
    await atSection(page, 'geo');
    await page.locator('[data-open="demo"]').click();
    const map = page.frameLocator('#demo iframe');
    const counts = map.locator('.counts b');
    await expect(counts).toHaveText(['10', '12']);
    await map.locator('#pairs').check();
    await expect(counts).toHaveText(['2','4']);
    await map.getByRole('radio',{ name: '250 м' }).click();
    await expect(counts).toHaveText(['0','0']);
    await map.locator('#pairs').uncheck();
    await expect(counts).toHaveText(['4', '4']);
    await map.getByRole('radio',{ name: '750 м' }).click();
    await expect(counts).toHaveText(['18', '21']);
    for(let i=0;i<3;i++)await map.locator('#minus').click();
    await expect(map.locator('#minus')).toBeDisabled();
    await expect(counts).toHaveText(['18','21']);
    await expect(map.locator('#sources')).toBeHidden();
    await map.locator('#attribution').click();
    await expect(map.locator('#sources')).toBeVisible();
    await map.locator('#plus').click();
    await expect(map.locator('#minus')).toBeEnabled();
    await map.locator('#reset').click();
    await expect(counts).toHaveText(['10', '12']);
    await page.locator('[aria-controls="about-map"]').click();
    await page.locator('#about-map summary').click();
    await expect(page.locator('#about-map .skills')).toContainText('NextGIS');
    await page.locator('[aria-controls="map-area"]').click();
    await expect(counts).toHaveText(['10','12']);
    await page.locator('#demo .close').click();
    await expect(page.locator('#demo')).toBeHidden();
    await atSection(page, 'geo');
  });
});

test.describe('Движение @webkit-responsive', () => {
  test.use({ contextOptions: { reducedMotion: 'no-preference' } });
  test('Первый переход использует мобильные снимки и сохраняет положение подписей по горизонтали', async ({page})=>{
    await page.setViewportSize({width:430,height:739});
    await page.goto(portfolio);
    await page.evaluate(()=>document.fonts.ready);
    const pictures=await page.locator('.sky img,.city').evaluateAll(async images=>{
      await Promise.all(images.map(image=>image.decode()));
      return images.map(image=>image.currentSrc.split('/').pop());
    });
    expect(pictures).toEqual(['panorama-mobile.webp','atlas-mobile.webp']);
    await expect(page.locator('.sky')).toHaveCSS('animation-name','none');
    const offsets=()=>page.locator('.pin span').evaluateAll(labels=>labels.map(label=>{
      const dot=label.parentElement.getBoundingClientRect();
      return Math.round(label.getBoundingClientRect().left-dot.left);
    }));
    await page.locator('#lis').evaluate(section=>section.scrollIntoView({behavior:'instant'}));
    await atSection(page,'lis');
    const initial=await offsets();
    await page.setViewportSize({width:430,height:854});
    expect(await offsets()).toEqual(initial);
  });

  test('На мобильном экране текст следует за пальцем без привязки и перерисовки сцен', async ({page})=>{
    await page.setViewportSize({width:430,height:739});
    await page.goto(portfolio);
    await page.evaluate(async()=>{
      await document.fonts.ready;
      document.querySelectorAll('.scroll-train-cab').forEach(el=>el.getAnimations().forEach(a=>a.finish()));
    });
    await expect(page.locator('html')).toHaveCSS('scroll-snap-type','none');
    await expect(page.locator('.atlas')).toHaveCSS('position','sticky');
    const start=await page.locator('#lis .story').evaluate(el=>el.getBoundingClientRect().top+scrollY);
    let last=0;
    for(const fraction of [0,.08,.17,.29,.44,.49,.53,.60,.71,.83,.96,1]){
      const info=await page.evaluate(async f=>{
        const target=Math.round((document.documentElement.scrollHeight-innerHeight)*f);
        scrollTo({top:target,behavior:'instant'});
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        const unchanged=[...document.querySelectorAll('.scene,.district,.panorama,.atlas')].every(el=>!el.style.transform&&!el.style.opacity);
        return {offset:scrollY-target,top:document.querySelector('#lis .story').getBoundingClientRect().top+scrollY,
          unchanged,train:document.querySelector('.scroll-train-cab').getBoundingClientRect().right};
      },fraction);
      expect(Math.abs(info.offset)).toBeLessThan(1.1);
      expect(Math.abs(info.top-start)).toBeLessThan(1);
      expect(info.unchanged).toBeTruthy();
      expect(info.train).toBeGreaterThan(last);
      last=info.train;
    }
  });
  test('Анимация, прокрутка и возврат на текущую станцию', async ({page})=>{
    const errors=[];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(portfolio);
    await page.evaluate(()=>document.fonts.ready);
    await expect(page.locator('.motion')).toHaveCount(0);
    const beam=page.locator('.river i');
    const before=await beam.evaluate(el=>el.getBoundingClientRect().x);
    await expect.poll(()=>beam.evaluate(el=>el.getBoundingClientRect().x)).not.toBe(before);
    await page.mouse.wheel(0,540);
    await atSection(page,'lis');
    await page.locator('.pin.lab').click();
    await expect(page.locator('#cases')).toBeVisible();
    await page.locator('#cases .close').click();
    await atSection(page,'lis');
    await page.locator('.pin.map').click();
    await atSection(page,'geo');
    await page.keyboard.press('ArrowRight');
    await atSection(page,'study');
    await page.locator('.brand').click();
    await atSection(page,'home');
    expect(errors).toEqual([]);
  });
});
