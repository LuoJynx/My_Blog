/* 写作台前端：无框架，直接操作 DOM。 */

const $ = (id) => document.getElementById(id);

const els = {
  list: $('list'),
  newBtn: $('new'),
  path: $('path'),
  save: $('save'),
  saveHint: null,
  togglePreview: $('toggle-preview'),
  previewLink: $('preview-link'),
  panes: $('panes'),
  title: $('title'),
  slug: $('slug'),
  description: $('description'),
  date: $('date'),
  tags: $('tags'),
  quote: $('quote'),
  featured: $('featured'),
  draft: $('draft'),
  body: $('body'),
  preview: $('preview'),
  status: $('status'),
  count: $('count'),
};

const state = {
  file: null,
  site: 'http://localhost:4321',
  posts: [],
  dirty: false,
  slugTouched: false,
};

/* ------------------------------- utilities ------------------------------- */

const today = () => new Date().toISOString().slice(0, 10);

const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (char) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char])
  );

const slugify = (value) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);

const setStatus = (text, kind = 'idle') => {
  els.status.textContent = text;
  const bar = els.status.closest('.status');
  if (bar) bar.dataset.state = kind;
};

const markDirty = () => {
  state.dirty = true;
  setStatus('有未保存的修改', 'dirty');
};

/* --------------------------- markdown rendering --------------------------- */

const inline = (text) => {
  let out = escapeHtml(text);
  out = out.replace(/`([^`]+)`/g, '<code>$1</code>');
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  out = out.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, '<img alt="$1" src="$2" loading="lazy">');
  out = out.replace(
    /\[([^\]]+)\]\(([^)\s]+)\)/g,
    '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>'
  );
  return out;
};

function renderMarkdown(source) {
  const lines = source.split(/\r?\n/);
  const html = [];
  let i = 0;
  let list = null;

  const closeList = () => {
    if (list) {
      html.push(`</${list}>`);
      list = null;
    }
  };

  while (i < lines.length) {
    const line = lines[i];

    if (/^```/.test(line)) {
      closeList();
      const lang = line.slice(3).trim();
      const buffer = [];
      i += 1;
      while (i < lines.length && !/^```/.test(lines[i])) {
        buffer.push(lines[i]);
        i += 1;
      }
      i += 1;
      html.push(
        `<pre><code${lang ? ` data-lang="${escapeHtml(lang)}"` : ''}>${escapeHtml(
          buffer.join('\n')
        )}</code></pre>`
      );
      continue;
    }

    if (!line.trim()) {
      closeList();
      i += 1;
      continue;
    }

    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    if (heading) {
      closeList();
      const level = heading[1].length;
      html.push(`<h${level}>${inline(heading[2])}</h${level}>`);
      i += 1;
      continue;
    }

    if (/^\s*([-*_])\1{2,}\s*$/.test(line)) {
      closeList();
      html.push('<hr>');
      i += 1;
      continue;
    }

    if (/^>\s?/.test(line)) {
      closeList();
      const buffer = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) {
        buffer.push(lines[i].replace(/^>\s?/, ''));
        i += 1;
      }
      html.push(`<blockquote>${buffer.map(inline).join('<br>')}</blockquote>`);
      continue;
    }

    const unordered = line.match(/^\s*[-*+]\s+(.*)$/);
    const ordered = line.match(/^\s*\d+\.\s+(.*)$/);

    if (unordered || ordered) {
      const type = unordered ? 'ul' : 'ol';
      if (list !== type) {
        closeList();
        html.push(`<${type}>`);
        list = type;
      }
      html.push(`<li>${inline((unordered || ordered)[1])}</li>`);
      i += 1;
      continue;
    }

    const buffer = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,6}\s|```|>|\s*[-*+]\s|\s*\d+\.\s)/.test(lines[i])
    ) {
      buffer.push(lines[i]);
      i += 1;
    }

    if (!buffer.length) {
      i += 1;
      continue;
    }

    html.push(`<p>${inline(buffer.join(' '))}</p>`);
  }

  closeList();
  return html.join('\n');
}

/* ------------------------------- data flow -------------------------------- */

async function loadList() {
  const response = await fetch('/api/posts');
  const payload = await response.json();
  state.site = payload.site || state.site;
  state.posts = payload.posts;

  els.list.innerHTML = '';

  if (!state.posts.length) {
    els.list.innerHTML = '<li class="empty">还没有文章，点上面的按钮开始。</li>';
    return;
  }

  for (const post of state.posts) {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'post-item';
    button.dataset.file = post.file;
    button.dataset.active = String(post.file === state.file);

    button.innerHTML = `
      <div class="post-item__title">${escapeHtml(post.title)}</div>
      <div class="post-item__meta">
        <span>${escapeHtml(post.date || '未设日期')}</span>
        ${post.draft ? '<span class="tag-dot" title="草稿"></span>' : ''}
        <span>${post.words} 字</span>
      </div>`;

    button.addEventListener('click', () => openPost(post.file));
    item.appendChild(button);
    els.list.appendChild(item);
  }
}

function setPreviewLink() {
  const slug = els.slug.value.trim();
  if (slug) {
    els.previewLink.href = `${state.site}/posts/${slug}`;
    els.previewLink.hidden = false;
  } else {
    els.previewLink.hidden = true;
  }
}

async function openPost(file) {
  if (state.dirty && !window.confirm('当前文章有未保存的修改，确定切换吗？')) return;

  const response = await fetch(`/api/post?file=${encodeURIComponent(file)}`);
  if (!response.ok) {
    setStatus('读取失败', 'error');
    return;
  }

  const payload = await response.json();

  state.file = file;
  state.dirty = false;
  state.slugTouched = true;

  els.title.value = payload.data.title;
  els.slug.value = payload.data.slug;
  els.description.value = payload.data.description;
  els.date.value = payload.data.date;
  els.tags.value = payload.data.tags.join(', ');
  els.quote.value = payload.data.quote ?? '';
  els.featured.checked = Boolean(payload.data.featured);
  els.draft.checked = Boolean(payload.data.draft);
  els.body.value = payload.body.trim();

  els.path.textContent = `src/content/posts/${file}`;
  setPreviewLink();
  updateCount();
  renderPreview();
  setStatus('已载入', 'idle');

  document.querySelectorAll('.post-item').forEach((item) => {
    item.dataset.active = String(item.dataset.file === file);
  });
}

function newPost() {
  if (state.dirty && !window.confirm('当前文章有未保存的修改，确定新建吗？')) return;

  state.file = null;
  state.dirty = false;
  state.slugTouched = false;

  els.title.value = '';
  els.slug.value = '';
  els.description.value = '';
  els.date.value = today();
  els.tags.value = '';
  els.quote.value = '';
  els.featured.checked = false;
  els.draft.checked = false;
  els.body.value = '';

  els.path.textContent = '新文章 · 尚未保存';
  els.previewLink.hidden = true;
  updateCount();
  renderPreview();
  setStatus('新文章', 'idle');
  els.title.focus();

  document.querySelectorAll('.post-item').forEach((item) => {
    item.dataset.active = 'false';
  });
}

async function savePost() {
  const payload = {
    file: state.file,
    title: els.title.value.trim(),
    slug: els.slug.value.trim(),
    description: els.description.value.trim(),
    date: els.date.value,
    tags: els.tags.value
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean),
    quote: els.quote.value.trim(),
    featured: els.featured.checked,
    draft: els.draft.checked,
    body: els.body.value,
  };

  if (!payload.title) {
    setStatus('标题不能为空', 'error');
    els.title.focus();
    return;
  }

  if (!payload.slug) {
    setStatus('请填写英文 URL 片段', 'error');
    els.slug.focus();
    return;
  }

  els.save.disabled = true;
  setStatus('正在保存…', 'idle');

  try {
    const response = await fetch('/api/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const result = await response.json();

    if (!response.ok) {
      setStatus(result.error || '保存失败', 'error');
      return;
    }

    state.file = result.file;
    state.dirty = false;
    els.path.textContent = `src/content/posts/${result.file}`;
    setPreviewLink();
    await loadList();
    document.querySelectorAll('.post-item').forEach((item) => {
      item.dataset.active = String(item.dataset.file === state.file);
    });
    setStatus(`已保存 · ${new Date().toLocaleTimeString('zh-CN')}`, 'ok');
  } catch (error) {
    setStatus(error instanceof Error ? error.message : '保存失败', 'error');
  } finally {
    els.save.disabled = false;
  }
}

/* --------------------------------- 视图 ---------------------------------- */

let previewTimer = 0;

const renderPreview = () => {
  const source = els.body.value;
  els.preview.innerHTML = source.trim()
    ? renderMarkdown(source)
    : '<p style="color:var(--tertiary)">正文预览会显示在这里。</p>';
};

const updateCount = () => {
  const count = els.body.value.replace(/\s/g, '').length;
  els.count.textContent = `${count} 字`;
};

/* -------------------------------- events --------------------------------- */

els.newBtn.addEventListener('click', newPost);
els.save.addEventListener('click', savePost);

els.body.addEventListener('input', () => {
  updateCount();
  markDirty();
  window.clearTimeout(previewTimer);
  previewTimer = window.setTimeout(renderPreview, 220);
});

[els.title, els.description, els.date, els.tags, els.quote].forEach((input) => {
  input.addEventListener('input', markDirty);
});

[els.featured, els.draft].forEach((input) => {
  input.addEventListener('change', markDirty);
});

els.title.addEventListener('input', () => {
  if (!state.file && !state.slugTouched) {
    const suggestion = slugify(els.title.value);
    if (suggestion) els.slug.value = suggestion;
  }
});

els.slug.addEventListener('input', () => {
  state.slugTouched = true;
  setPreviewLink();
});

els.togglePreview.addEventListener('click', () => {
  const next = els.panes.dataset.preview === 'on' ? 'off' : 'on';
  els.panes.dataset.preview = next;
  els.togglePreview.textContent = next === 'on' ? '编辑' : '预览';
  if (next === 'on') renderPreview();
});

document.addEventListener('keydown', (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
    event.preventDefault();
    savePost();
  }
});

window.addEventListener('beforeunload', (event) => {
  if (state.dirty) {
    event.preventDefault();
    event.returnValue = '';
  }
});

/* --------------------------------- 启动 ---------------------------------- */

els.panes.dataset.preview = window.innerWidth < 1100 ? 'off' : 'on';
els.togglePreview.textContent = els.panes.dataset.preview === 'on' ? '编辑' : '预览';
els.date.value = today();
renderPreview();
setStatus('就绪');
loadList().catch(() => setStatus('无法读取文章列表', 'error'));
