// スマホ用メニューの開閉
(function () {
  const toggle = document.querySelector('.menu-toggle');
  const nav = document.getElementById('global-nav');
  if (!toggle || !nav) return;

  const setOpen = (open) => {
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'メニューを閉じる' : 'メニューを開く');
    nav.classList.toggle('is-open', open);
  };

  toggle.addEventListener('click', () => {
    setOpen(toggle.getAttribute('aria-expanded') !== 'true');
  });

  // メニュー内のリンクを押したら閉じる
  nav.addEventListener('click', (e) => {
    if (e.target.closest('a')) setOpen(false);
  });

  // Escキーで閉じる
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') setOpen(false);
  });
})();

// メニューに、いま見ている場所を表示する
(function () {
  const links = [...document.querySelectorAll('.global-nav a[href^="#"]')];
  if (!links.length || !('IntersectionObserver' in window)) return;

  // 画面の中央あたりに来た区画を「いま見ている場所」とする
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      const link = links.find((a) => a.hash === '#' + entry.target.id);
      if (entry.isIntersecting) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
  }, { rootMargin: '-45% 0px -54% 0px' });

  links.forEach((a) => {
    const section = document.querySelector(a.hash);
    if (section) observer.observe(section);
  });
})();

// 制作実績：選んだ作品の本物のサイトを、その場で触れるようにする
(function () {
  const list = document.querySelector('.works-list');
  const picker = document.querySelector('.picker');
  const template = document.getElementById('viewer-template');
  const lead = document.getElementById('works-lead');
  if (!list || !picker || !template) return;

  // プレビューの中のサイトに伝える画面の幅
  const SCREEN_WIDTH = { phone: 375, pc: 1280 };

  const tabs = [...picker.querySelectorAll('[role="tab"]')];
  const panels = tabs.map((tab) => document.getElementById(tab.getAttribute('aria-controls')));
  const viewer = template.content.firstElementChild.cloneNode(true);
  const frame = viewer.querySelector('.viewer__frame');
  const poster = viewer.querySelector('.viewer__poster');
  const startButton = viewer.querySelector('.viewer__start');
  const status = viewer.querySelector('.viewer__status');
  let current = 0;
  let site = null; // 表示中の iframe

  // 枠の大きさに合わせて、サイトを縮小して収める
  const fit = () => {
    if (!site) return;
    const width = SCREEN_WIDTH[viewer.dataset.device];
    const scale = frame.clientWidth / width;
    site.style.width = width + 'px';
    site.style.height = Math.ceil(frame.clientHeight / scale) + 'px';
    site.style.transform = 'scale(' + scale + ')';
  };

  // 読み込み前に見せておく画面写真
  const setPoster = () => {
    const panel = panels[current];
    const isPhone = viewer.dataset.device === 'phone';
    poster.src = (isPhone && panel.dataset.posterPhone) || panel.querySelector('.work__visual img').getAttribute('src');
  };

  const stop = () => {
    if (site) site.remove();
    site = null;
    viewer.classList.remove('is-live', 'is-loading');
    status.textContent = '';
  };

  const start = () => {
    stop();
    const panel = panels[current];
    const next = document.createElement('iframe');
    next.className = 'viewer__site';
    next.title = panel.querySelector('.work__name').textContent + 'のサイト（プレビュー）';
    next.src = panel.querySelector('.work__visual').href;
    next.addEventListener('load', () => {
      if (site !== next) return;
      viewer.classList.remove('is-loading');
      viewer.classList.add('is-live');
      status.textContent = '枠の中を指やマウスで動かせます。';
    });
    site = next;
    viewer.classList.add('is-loading');
    status.textContent = '読み込んでいます…';
    frame.append(next);
    fit();
  };

  const select = (index) => {
    current = index;
    stop();
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(i === index));
      tab.tabIndex = i === index ? 0 : -1;
      panels[i].hidden = i !== index;
    });
    panels[index].querySelector('.work').prepend(viewer);
    setPoster();
    status.textContent = '押すと、本物のサイトが動きます。';
  };

  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => {
      if (i === current && site) return;
      select(i);
      start();
    });
    tab.addEventListener('keydown', (e) => {
      const to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      tabs[(to + tabs.length) % tabs.length].focus();
    });
  });

  startButton.addEventListener('click', () => {
    start();
    site.focus({ preventScroll: true });
  });

  // スマホ表示とPC表示の切り替え（サイトは読み直さない）
  viewer.addEventListener('change', (e) => {
    if (e.target.name !== 'device') return;
    viewer.dataset.device = e.target.value;
    setPoster();
    fit();
  });

  if ('ResizeObserver' in window) new ResizeObserver(fit).observe(frame);
  else window.addEventListener('resize', fit);

  list.classList.add('is-picked');
  list.setAttribute('role', 'presentation');
  panels.forEach((panel, i) => {
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tabs[i].id);
  });
  if (lead) lead.textContent = lead.dataset.liveText;
  picker.hidden = false;
  select(0);
})();

// 料金：2つの質問から、合うプランと目安を出す（金額は料金表から読み取る）
(function () {
  const checker = document.querySelector('.checker');
  const message = document.getElementById('message');
  if (!checker || !message) return;

  const empty = checker.querySelector('.checker__empty');
  const answer = checker.querySelector('.checker__answer');
  const planLine = checker.querySelector('.checker__plan');
  const rows = checker.querySelector('.checker__rows');
  const sendButton = checker.querySelector('.checker__send');
  const filledNote = document.getElementById('message-filled');
  const formTitle = document.getElementById('form-title');

  const readPlan = (key) => {
    const card = document.querySelector('.plan[data-plan="' + key + '"]');
    const regular = card.querySelector('.plan__regular');
    return {
      name: card.querySelector('.plan__name').textContent.trim(),
      price: card.querySelector('.plan__price').textContent.replace('モニター価格', '').trim(),
      regular: regular ? regular.textContent.trim() : '',
    };
  };
  const plans = { light: readPlan('light'), standard: readPlan('standard'), support: readPlan('support') };

  const chosen = (name) => checker.querySelector('input[name="' + name + '"]:checked');
  const labelOf = (input) => input.closest('label').textContent.trim();
  const monitorPrice = (plan) => ['モニター価格 ' + plan.price, plan.regular];

  const diagnose = (need, update) => {
    const support = plans.support.name + ' ' + plans.support.price;
    const result = { rows: [] };

    if (need === 'unsure') {
      result.plan = '何を載せるかは、一緒に決められます';
      result.short = 'プランは相談して決めたい';
      result.rows.push([plans.light.name, monitorPrice(plans.light)], [plans.standard.name, monitorPrice(plans.standard)]);
    } else {
      const names = [plans[need].name].concat(update === 'support' ? plans.support.name : []);
      result.plan = names.map((n) => '「' + n + '」').join('と') + 'が合いそうです';
      result.short = names.join('と');
      result.rows.push(['制作費', monitorPrice(plans[need])]);
    }

    result.rows.push(['公開後', {
      self: 'ご自身で更新できる形にします',
      support: support,
      unsure: 'ご自身での更新も、' + support + 'も選べます',
    }[update]]);
    return result;
  };

  const update = () => {
    const need = chosen('need');
    const after = chosen('update');
    if (!need || !after) return;
    const result = diagnose(need.value, after.value);
    planLine.textContent = result.plan;
    rows.replaceChildren(...result.rows.flatMap(([term, detail]) => {
      const dt = document.createElement('dt');
      const dd = document.createElement('dd');
      dt.textContent = term;
      // 金額は「モニター価格」「通常価格」を1行ずつ見せる
      dd.append(...[].concat(detail).map((line) => {
        const span = document.createElement('span');
        span.textContent = line;
        return span;
      }));
      return [dt, dd];
    }));
    empty.hidden = true;
    answer.hidden = false;
  };

  // 結果をご相談内容の先頭に入れる。やり直したときは前の結果だけを入れ替え、書いた文章は残す
  let inserted = '';
  const sendToForm = () => {
    const need = chosen('need');
    const after = chosen('update');
    const block = [
      '【プラン診断の結果】',
      '載せたいもの：' + labelOf(need),
      '公開後の更新：' + labelOf(after),
      '合いそうなプラン：' + diagnose(need.value, after.value).short,
      '', '',
    ].join('\n');
    const written = inserted && message.value.startsWith(inserted) ? message.value.slice(inserted.length) : message.value;
    message.value = block + written;
    inserted = block;
    message.dispatchEvent(new Event('input', { bubbles: true }));
    filledNote.hidden = false;
    formTitle.scrollIntoView();
    formTitle.focus({ preventScroll: true });
  };

  checker.addEventListener('change', update);
  sendButton.addEventListener('click', sendToForm);
  checker.hidden = false;
  update(); // 戻るボタンで選択が残っているときのため
})();

// お問い合わせフォーム：入力の確認と、同じページでの完了表示
(function () {
  const form = document.querySelector('.form');
  const done = document.querySelector('.form-done');
  if (!form || !done || !window.fetch) return;

  const submitButton = form.querySelector('.form__submit');
  const failure = form.querySelector('.form__failure');
  const EMAIL_FORMAT = 'メールアドレスの形をご確認ください（例：name@example.com）。';

  // 問題があれば案内文を、なければ空文字を返す
  const checks = {
    name: (v) => (v.trim() ? '' : 'お名前を入力してください。'),
    email: (v) => {
      if (!v.trim()) return 'メールアドレスを入力してください。';
      if (/[\u3000\uFF01-\uFF5E]/.test(v)) return '全角の文字が入っています。半角で入力してください。';
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? '' : EMAIL_FORMAT;
    },
    message: (v) => (v.trim() ? '' : 'ご相談内容を入力してください。'),
  };

  const showError = (field, text) => {
    document.getElementById(field.id + '-error').textContent = text;
    if (text) field.setAttribute('aria-invalid', 'true');
    else field.removeAttribute('aria-invalid');
  };
  const validate = (field) => {
    const text = checks[field.name](field.value);
    showError(field, text);
    return !text;
  };

  const fields = Object.keys(checks).map((name) => form.elements[name]);
  fields.forEach((field) => {
    // 一度入力した欄だけ確認し、案内が出ているあいだは入力のたびに見直す
    let touched = false;
    field.addEventListener('input', () => {
      touched = true;
      if (field.hasAttribute('aria-invalid')) validate(field);
    });
    field.addEventListener('blur', () => { if (touched) validate(field); });
  });

  const setSending = (sending) => {
    submitButton.disabled = sending;
    submitButton.textContent = sending ? '送信中…' : '送信する';
    form.setAttribute('aria-busy', String(sending));
  };

  const finish = () => {
    done.querySelector('.form-done__email').textContent = form.elements.email.value.trim();
    form.hidden = true;
    done.hidden = false;
    done.focus();
  };

  form.noValidate = true;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (submitButton.disabled) return;
    failure.textContent = '';
    const invalid = fields.filter((field) => !validate(field));
    if (invalid.length) {
      invalid[0].focus();
      return;
    }

    setSending(true);
    let response;
    try {
      response = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
    } catch (error) {
      setSending(false);
      failure.textContent = '送信できませんでした。電波の状態を確かめて、もう一度お試しください。LINEからのご相談も受け付けています。';
      return;
    }
    if (response.ok) {
      finish();
      return;
    }

    // メールアドレスの指摘は、その欄に表示する
    const result = await response.json().catch(() => ({}));
    if ((result.errors || []).some((err) => err.field === 'email')) {
      setSending(false);
      showError(form.elements.email, EMAIL_FORMAT);
      form.elements.email.focus();
      return;
    }

    // ロボット対策などでページ内の送信が受け付けられないときは、通常の送信に切り替える
    form.submit();
  });

  // 通常の送信のあとに「戻る」で帰ってきたとき、ボタンを押せる状態に戻す
  window.addEventListener('pageshow', () => { if (!form.hidden) setSending(false); });
})();

// フッターの年号を自動更新
(function () {
  const year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();
})();
