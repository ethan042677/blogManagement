const test = require('node:test')
const assert = require('node:assert/strict')
// 渲染测试不访问对象存储，也不需要本地存储凭据。
const storagePath = require.resolve('../storage/rustfs')
require.cache[storagePath] = { id: storagePath, filename: storagePath, loaded: true, exports: {} }
const { renderMarkdown } = require('../utils/articleContent')

test('常用语言和别名生成高亮', () => {
    for (const [language, code, canonical] of [
        ['rust', 'fn main() { let x = 42; }', 'rust'],
        ['js', 'const x = 42;', 'javascript'],
        ['ts', 'const x: number = 42;', 'typescript'],
        ['json', '{"answer": 42}', 'json'],
        ['html', '<div>42</div>', 'markup'],
        ['python', 'def answer(): return 42', 'python'],
        ['bash', 'echo "answer"', 'bash'],
    ]) {
        const html = renderMarkdown('```' + language + '\n' + code + '\n```')
        assert.ok(html.includes('class="language-' + canonical + '"'), language)
        assert.match(html, /class="token [^"]+"/)
    }
})

test('未知和缺省语言安全转义并保留缩进换行', () => {
    for (const language of ['', 'unknown', 'constructor', '__proto__']) {
        const html = renderMarkdown('```' + language + '\n  <script>alert(1)</script>\n    next\n```')
        assert.ok(html.includes('  &lt;script&gt;alert(1)&lt;/script&gt;\n    next\n'))
        assert.ok(!html.includes('<script>'))
        assert.ok(!html.includes('class="token '))
    }
})

test('标题列表段落保留语义结构', () => {
    const html = renderMarkdown('## 章节\n\n正文\n\n### 小节\n\n#### 子节\n\n- 第一项\n- 第二项')
    for (const tag of ['h2', 'h3', 'h4', 'p', 'ul', 'li']) assert.ok(html.includes('<' + tag + '>'))
})

test('正文禁用原始 HTML，高亮代码安全转义', () => {
    assert.ok(!renderMarkdown('<img src=x onerror=alert(1)>').includes('<img'))
    const html = renderMarkdown('```html\n<script>alert(1)</script>\n```')
    assert.ok(!html.includes('<script>'))
    assert.match(html, /&lt;/)
})
