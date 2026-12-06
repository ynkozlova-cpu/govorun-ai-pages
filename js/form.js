/* form.js — заявка на демонстрацию: валидация + отправка на сервер.
   Успешное сообщение показывается только после подтверждения сервера.
   Если сервера нет (статический хостинг), заявка открывается
   как готовое письмо в почтовой программе клиента — без имитации успеха. */
(function () {
  'use strict';

  var form = document.getElementById('lead-form');
  if (!form) return;

  var statusBox = document.getElementById('form-status');
  var submitBtn = form.querySelector('[type="submit"]');

  var LEADS_EMAIL = 'ynkozlova@gmail.com';
  var INTEREST_LABELS = {
    robots: 'Голосовые AI-роботы',
    trainer: 'AI-тренажёр для сотрудников',
    both: 'Оба решения',
    explore: 'Пока хочу разобраться'
  };

  /* Запасной канал для статического хостинга (без Node.js):
     открываем в почтовой программе клиента готовое письмо с заявкой.
     Это честный рабочий способ связи — успех не имитируется. */
  function openMailto(payload) {
    var lines = [
      'Имя: ' + payload.name,
      'Телефон: ' + payload.phone,
      payload.email ? 'Email: ' + payload.email : '',
      payload.company ? 'Компания: ' + payload.company : '',
      'Интерес: ' + (INTEREST_LABELS[payload.interest] || payload.interest),
      payload.task ? 'Сообщение: ' + payload.task : '',
      '',
      'Источник: сайт «Говорун AI» (' + payload.source + ')'
    ].filter(function (l) { return l !== ''; });
    var href = 'mailto:' + LEADS_EMAIL +
      '?subject=' + encodeURIComponent('Заявка с сайта Говорун AI') +
      '&body=' + encodeURIComponent(lines.join('\n'));
    window.location.href = href;
    setStatus('ok', 'Открываем вашу почтовую программу — в письме уже есть все данные заявки, просто нажмите «Отправить». Если письмо не открылось, напишите нам напрямую: ' + LEADS_EMAIL + ' или в Telegram t.me/ynkozlova.');
  }

  function resolveApiBase() {
    // Адрес API задаётся хостингом превью через window.__API_BASE__
    var raw = window.__API_BASE__ || '';
    if (raw && raw.indexOf('__PORT') !== 0) return raw; // placeholder переписан при деплое
    var host = location.hostname;
    if (host === 'localhost' || host === '127.0.0.1' || host === '[::1]') {
      // локальная проверка: статику и API отдаёт один сервер
      return location.origin;
    }
    // Прод (Render и любой хостинг, где Express раздаёт сайт и API):
    // относительный путь — запрос уходит на тот же домен
    return '';
  }

  function setStatus(kind, msg) {
    statusBox.className = 'form-status is-visible form-status--' + kind;
    statusBox.textContent = msg;
    statusBox.setAttribute('role', kind === 'ok' ? 'status' : 'alert');
  }

  function clearStatus() {
    statusBox.className = 'form-status';
    statusBox.textContent = '';
  }

  function setError(input, msg) {
    var err = document.getElementById(input.id + '-error');
    if (err) err.textContent = msg || '';
    input.setAttribute('aria-invalid', msg ? 'true' : 'false');
    return !msg;
  }

  function digitsCount(v) {
    return (v.replace(/\D/g, '') || '').length;
  }

  function validate() {
    var ok = true;
    var name = form.elements.name;
    var phone = form.elements.phone;
    var email = form.elements.email;
    var interest = form.querySelector('input[name="interest"]:checked');
    var consent = form.elements.consent;

    ok = setError(name, name.value.trim().length >= 2 ? '' : 'Укажите, как к вам обращаться') && ok;
    ok = setError(phone, digitsCount(phone.value) >= 10 ? '' : 'Укажите телефон в международном или городском формате') && ok;

    if (email.value.trim()) {
      ok = setError(email, /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim()) ? '' : 'Проверьте адрес почты') && ok;
    } else {
      setError(email, '');
    }

    var interestErr = document.getElementById('interest-error');
    if (interestErr) {
      if (!interest) { interestErr.textContent = 'Выберите, что хотите посмотреть'; ok = false; }
      else interestErr.textContent = '';
    }

    var consentErr = document.getElementById('consent-error');
    if (consentErr) {
      if (!consent.checked) { consentErr.textContent = 'Без согласия мы не сможем обработать заявку'; ok = false; }
      else consentErr.textContent = '';
    }

    return ok;
  }

  // Живая валидация при вводе
  ['name', 'phone', 'email'].forEach(function (n) {
    var el = form.elements[n];
    if (el) el.addEventListener('input', function () { setError(el, ''); });
  });
  form.querySelectorAll('input[name="interest"]').forEach(function (r) {
    r.addEventListener('change', function () {
      var e = document.getElementById('interest-error');
      if (e) e.textContent = '';
    });
  });
  var consent = form.elements.consent;
  if (consent) consent.addEventListener('change', function () {
    var e = document.getElementById('consent-error');
    if (e) e.textContent = '';
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    clearStatus();
    if (!validate()) {
      setStatus('err', 'Проверьте выделенные поля — без них мы не сможем связаться с вами.');
      var firstInvalid = form.querySelector('[aria-invalid="true"]');
      if (firstInvalid) firstInvalid.focus();
      return;
    }

    var payload = {
      name: form.elements.name.value.trim(),
      phone: form.elements.phone.value.trim(),
      company: form.elements.company.value.trim(),
      email: form.elements.email.value.trim(),
      interest: form.querySelector('input[name="interest"]:checked').value,
      task: form.elements.task.value.trim(),
      consent: true,
      source: form.getAttribute('data-source') || 'site',
      // honeypot: поле скрыто от людей, заполняется только ботами
      website: form.elements.website ? form.elements.website.value : ''
    };

    submitBtn.disabled = true;
    submitBtn.textContent = 'Отправляем…';

    fetch(resolveApiBase() + '/api/lead', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      credentials: 'same-origin'
    })
      .then(function (res) {
        // Тело ошибки разбираем там же, чтобы различать причины отказа
        return res.json().catch(function () { return null; }).then(function (data) {
          if (data === null) {
            // Ответ не JSON (страница ошибки хостинга) — сервера приёма нет:
            // статический хостинг, заявка уйдёт письмом из почтовой программы
            var noApi = new Error('no API');
            noApi.code = 'no_api';
            throw noApi;
          }
          if (!res.ok || !data.ok) {
            var err = new Error(data.error ? data.error : 'HTTP ' + res.status);
            err.code = data.error ? data.error : 'http_' + res.status;
            throw err;
          }
          return data;
        });
      })
      .then(function (data) {
        setStatus('ok', 'Спасибо! Заявка принята — мы свяжемся с вами, чтобы согласовать демонстрацию.');
        form.reset();
      })
      .catch(function (err) {
        if (err && (err.code === 'no_api' || !err.code)) {
          // Сервера приёма заявок нет (статический хостинг) или сеть недоступна —
          // открываем готовое письмо в почтовой программе клиента
          openMailto(payload);
        } else if (err && err.code === 'storage_not_configured') {
          // Канал приёма заявок ещё не подключён — честно говорим об этом
          // и предлагаем прямые каналы связи. Успех не имитируем.
          setStatus('err', 'Онлайн-приём заявок пока не подключён. Позвоните нам: +7 (913) 215-97-66, напишите на почту ynkozlova@gmail.com или в Telegram t.me/ynkozlova.');
        } else {
          // Ошибка отправки (например, почтовый сервер недоступен):
          // успеха не показываем, предлагаем повторить или связаться напрямую
          setStatus('err', 'Заявку сейчас не удалось отправить. Попробуйте ещё раз через минуту — введённые данные сохранятся в форме. Если не получится, позвоните: +7 (913) 215-97-66 или напишите в Telegram t.me/ynkozlova.');
        }
      })
      .finally(function () {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Запросить демонстрацию';
      });
  });
})();
