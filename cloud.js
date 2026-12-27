(function (root) {
  const panel = document.getElementById?.('cloud-account');
  if (!panel || !['http:', 'https:'].includes(location.protocol)) return;

  const guestKey = 'silver-city-rescue-v1';
  const activeKey = 'silver-city-active-player';
  const accountKey = player => guestKey + ':account:' + player;
  const backupKey = player => accountKey(player) + ':previous';
  const usernamePattern = /^[a-z0-9_]{3,24}$/;
  const active = readActive();
  let account = null;
  let signup = false;
  let busy = false;
  let conflict = false;
  let serviceAvailable = false;
  let timer;
  let game;
  let message = '';

  function readActive() {
    try {
      const player = sessionStorage.getItem(activeKey);
      return usernamePattern.test(player ?? '') ? player : '';
    } catch {
      return '';
    }
  }

  function checkpoint(player = active) {
    try {
      const saved = JSON.parse(localStorage.getItem(accountKey(player)));
      if (saved?.data && Number.isSafeInteger(saved.revision)) return saved;
    } catch {
      // A blocked or cleared browser store is treated as an empty cache.
    }
    return { revision: 0, data: null, dirty: false };
  }

  function priorCampaign() {
    try { return localStorage.getItem(backupKey(active)); }
    catch { return null; }
  }

  function saveStatus() {
    if (!active) return 'Guest checkpoint status is shown in the game.';
    if (conflict) return 'Save conflict · Choose a checkpoint in Cloud saves.';
    if (checkpoint().dirty) return 'Checkpoint saved here · Cloud sync pending.';
    if (account?.player === active && checkpoint().revision) return 'Checkpoint synced to your account.';
    return 'Account checkpoint stored in this browser.';
  }

  function updateDashboard() {
    if (!active) return; // The game owns guest persistence status.
    const label = document.querySelector?.('[data-command-save]');
    if (label) label.textContent = saveStatus();
  }

  function render() {
    updateDashboard();
    if (!serviceAvailable && !active) return;
    const connected = account?.player === active;
    panel.hidden = false;
    const control = (action, label) => '<button type="button" data-cloud="' + action + '"' +
      (busy ? ' disabled' : '') + '>' + label + '</button>';
    const open = panel.querySelector('details')?.open ?? Boolean(conflict);
    const title = active ? 'Cloud saves · ' + active : 'Cloud saves';
    const signIn = '<form><label>Username <input name="username" required minlength="3" maxlength="24" autocomplete="username"></label>' +
      '<label>Password <input name="password" type="password" minlength="12" maxlength="128" required autocomplete="current-password"></label>' +
      '<div class="row"><button name="intent" value="login"' + (busy ? ' disabled' : '') + '>Sign in</button>' +
      (signup ? '<button name="intent" value="register"' + (busy ? ' disabled' : '') + '>Create account</button>' : '') + '</div></form>';
    const notice = document.createElement('p');
    notice.setAttribute('role', 'status');
    notice.textContent = message;
    panel.innerHTML = '<details' + (open ? ' open' : '') + '><summary>' + title +
      '</summary><div class="cloud-controls">' + (!account ? signIn :
        '<p>Signed in as <strong>' + account.player + '</strong>.</p>') +
      (!connected && account ? '<p>Choose where to continue. Your guest save remains available.</p><div class="row">' +
        (account.data ? control('download', 'Continue cloud save') : '') +
        (checkpoint(account.player).data ? control('offline', 'Continue this device’s account save') : '') +
        control('upload', account.data ? 'Replace cloud with current game' : 'Use this browser’s save') + '</div>' : '') +
      (connected && conflict ? '<p>Two save versions are available. Loading the cloud copy keeps a backup of this browser’s account save.</p><div class="row">' +
        control('download', 'Load cloud save') + control('upload', 'Keep this browser’s save') + '</div>' : '') +
      (connected && !conflict ? '<div class="row">' + control('sync', 'Sync now') + '</div>' : '') +
      (active || account ? '<div class="row">' + control('logout', 'Sign out to guest') + '</div>' : '') +
      (active && priorCampaign() ? '<div class="row">' +
        control('backup', 'Download previous campaign') + '</div>' : '') + '</div></details>';
    panel.querySelector('.cloud-controls').prepend(notice);
  }

  async function request(endpoint, method = 'GET', body) {
    const result = await fetch('api/' + endpoint, {
      method, cache: 'no-store', credentials: 'same-origin',
      ...(method === 'GET' ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body ?? {}) })
    });
    const value = await result.json();
    if (!result.ok) throw Object.assign(new Error(value.error ?? 'Could not sync.'), { status: result.status, value });
    return value;
  }

  function snapshot() {
    return game.snapshot();
  }

  function selectAccount(player, revision, data) {
    game.validate(data);
    const previous = checkpoint(player);
    if (previous.data && previous.data !== data) localStorage.setItem(backupKey(player), previous.data);
    localStorage.setItem(accountKey(player), JSON.stringify({ revision, data, dirty: false }));
    sessionStorage.setItem(activeKey, player);
    location.reload();
  }

  function schedule() {
    clearTimeout(timer);
    if (active && account?.player === active && !conflict) {
      timer = setTimeout(() => run(sync), 300);
    }
  }

  async function put(data, revision) {
    try {
      return await request('save', 'PUT', { username: account.player, revision, data });
    } catch (error) {
      if (error.status === 409) {
        account = { ...account, ...error.value };
        conflict = true;
      }
      if (error.status === 401 || error.status === 403) account = null;
      throw error;
    }
  }

  async function sync() {
    if (!active || account?.player !== active || conflict) return;
    const saved = checkpoint();
    if (!saved.dirty) {
      const remote = await request('session');
      account = remote.player ? remote : null;
      if (account?.player === active && remote.revision !== saved.revision) {
        conflict = true;
        message = 'A newer cloud checkpoint is available.';
      } else message = 'No changes to upload.';
      return;
    }
    const result = await put(saved.data, saved.revision);
    const newest = checkpoint();
    const dirty = newest.data !== saved.data;
    localStorage.setItem(accountKey(active), JSON.stringify({ ...newest, revision: result.revision, dirty }));
    account = { ...account, revision: result.revision, data: saved.data };
    message = dirty ? 'Saving newer changes…' : 'Saved to your account.';
    if (dirty) schedule();
  }

  async function run(task) {
    if (busy) return;
    busy = true;
    render();
    try { await task(); }
    catch (error) {
      message = error instanceof TypeError ? 'Cloud connection unavailable. Checkpoint kept in this browser.' : error.message;
    } finally {
      busy = false;
      render();
    }
  }

  function readyToSwitch() {
    if (!game.idle()) throw new Error('Suspend the battle or return to the command room first.');
  }

  panel.addEventListener('submit', event => {
    event.preventDefault();
    const form = new FormData(event.target);
    run(async () => {
      readyToSwitch();
      account = await request(event.submitter?.value === 'register' ? 'register' : 'login', 'POST',
        { name: form.get('username'), password: form.get('password') });
      signup = account.signup;
      reconcile();
    });
  });

  panel.addEventListener('click', event => {
    const action = event.target.closest('button[data-cloud]')?.dataset.cloud;
    if (!action) return;
    run(async () => {
      if (action === 'sync') return sync();
      if (action === 'backup') return game.download(priorCampaign());
      readyToSwitch();
      if (action === 'logout') {
        await request('logout', 'POST');
        sessionStorage.removeItem(activeKey);
        location.reload();
      } else if (action === 'offline' && account && checkpoint(account.player).data) {
        sessionStorage.setItem(activeKey, account.player);
        location.reload();
      } else if (action === 'download' && account?.data) {
        selectAccount(account.player, account.revision, account.data);
      } else if (action === 'upload' && account) {
        const data = snapshot();
        game.validate(data);
        const result = await put(data, account.revision);
        // A newer browser checkpoint may have arrived while the request was pending.
        if (snapshot() !== data || !game.idle()) {
          account = { ...account, ...result, data };
          conflict = true;
          message = 'The game changed during sync. Choose a save again.';
          return;
        }
        selectAccount(account.player, result.revision, data);
      }
    });
  });

  function reconcile() {
    if (active && account?.player === active) {
      const saved = checkpoint();
      conflict = saved.revision !== account.revision;
      if (conflict && saved.data === account.data) {
        localStorage.setItem(accountKey(active), JSON.stringify({ ...saved, revision: account.revision, dirty: false }));
        conflict = false;
      }
      message = conflict ? 'Choose which checkpoint to continue.' : 'Account save ready.';
      if (saved.dirty && !conflict) schedule();
    } else {
      conflict = false;
      message = account ? 'Choose a save to continue.' : active ? 'Sign in to sync your account save.' : '';
    }
  }

  root.SilverCloud = {
    active,
    status: saveStatus,
    read() { return active ? checkpoint().data : localStorage.getItem(guestKey); },
    save(data) {
      if (!active) return localStorage.setItem(guestKey, data);
      const saved = checkpoint();
      if (saved.data === data) return;
      localStorage.setItem(accountKey(active), JSON.stringify({ ...saved, data, dirty: true }));
      updateDashboard();
      schedule();
    },
    async start(adapter) {
      game = adapter;
      try {
        const session = await request('session');
        serviceAvailable = true;
        signup = session.signup;
        account = session.player ? session : null;
        reconcile();
      } catch {
        message = 'Cloud connection unavailable. Checkpoint kept in this browser.';
      }
      render();
    }
  };
})(globalThis);
