import {chromium,expect} from '@playwright/test';
import {mkdtemp,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createApp} from '../apps/api/src/app.ts';
process.env.NODE_ENV='test';
const dir=await mkdtemp(join(tmpdir(),'workbench-ui-'));
const app=await createApp({dataDir:dir});await app.listen({port:3100,host:'127.0.0.1'});
const browser=await chromium.launch({channel:'msedge',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1440,height:1000}});const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:3100');await page.getByLabel('工作台密码').fill('browser-test-password');await page.getByRole('button',{name:'开始使用',exact:true}).click();
 await expect(page.getByRole('heading',{name:'把精力，留给重要的事。'})).toBeVisible();
 await page.getByRole('link',{name:'项目',exact:true}).click();await page.getByRole('button',{name:'新建项目',exact:true}).click();await page.getByLabel('标题',{exact:true}).fill('第一版开发');await page.getByRole('button',{name:'保存项目'}).click();await expect(page.getByRole('heading',{name:'第一版开发'})).toBeVisible();
 await page.getByRole('link',{name:/^任务/}).click();await page.getByRole('button',{name:'新建任务',exact:true}).click();await page.getByLabel('标题',{exact:true}).fill('完成工作台首版验收');await page.getByLabel('所属项目').selectOption({label:'第一版开发'});await page.getByRole('button',{name:'保存任务'}).click();await expect(page.getByRole('button',{name:'完成 完成工作台首版验收',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'完成 完成工作台首版验收',exact:true}).click();await expect(page.getByRole('button',{name:'重新打开 完成工作台首版验收',exact:true})).toBeVisible();
 await page.reload();await expect(page.getByRole('button',{name:'重新打开 完成工作台首版验收',exact:true})).toBeVisible();
 await page.getByRole('link',{name:'日历',exact:true}).click();await expect(page.locator('.fc-dayGridMonth-view')).toBeVisible();await page.getByRole('button',{name:'周',exact:true}).click();await expect(page.locator('.fc-timeGridWeek-view')).toBeVisible();await page.getByRole('button',{name:'日',exact:true}).click();await expect(page.locator('.fc-timeGridDay-view')).toBeVisible();
 await page.getByRole('button',{name:'新建日程',exact:true}).click();await page.getByLabel('标题',{exact:true}).fill('首版回顾');await page.getByLabel('开始',{exact:true}).fill('2026-12-12T09:00');await page.getByLabel('结束',{exact:true}).fill('2026-12-12T10:00');await page.getByRole('button',{name:'保存日程'}).click();await expect(page.getByRole('dialog')).toHaveCount(0);
 await page.getByRole('link',{name:'笔记',exact:true}).click();await page.getByRole('button',{name:'新建笔记',exact:true}).click();await page.getByLabel('标题',{exact:true}).fill('开发日志');await page.locator('textarea').fill('# 验收记录\n任务、日历与笔记均已联通。');await page.getByText('预览',{exact:true}).click();await expect(page.getByRole('heading',{name:'验收记录'})).toBeVisible();await page.getByRole('button',{name:'保存笔记'}).click();await expect(page.getByRole('heading',{name:'开发日志'})).toBeVisible();
 await page.getByRole('link',{name:'文件',exact:true}).click();await page.getByLabel('上传文件').setInputFiles({name:'验收.txt',mimeType:'text/plain',buffer:Buffer.from('attachment test')});await expect(page.getByText('验收.txt',{exact:true})).toBeVisible();
 await page.getByRole('link',{name:'概览',exact:true}).click();await mkdir('test-results',{recursive:true});await page.screenshot({path:'test-results/overview.png',fullPage:true});await page.setViewportSize({width:390,height:844});await expect(page.getByRole('button',{name:'切换导航'})).toBeVisible();await page.screenshot({path:'test-results/mobile.png',fullPage:true});
 expect(errors).toEqual([]);console.log('浏览器验收通过：初始化、项目、任务、刷新持久化、月周日日历、日程、Markdown、文件和移动视图。');
}finally{await browser.close();await app.close();await rm(dir,{recursive:true,force:true});}

