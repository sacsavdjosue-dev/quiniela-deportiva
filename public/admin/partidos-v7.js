/* QuiniFut Admin V5 - modulos originales unificados, sin alterar su codigo */
/* ----- MODULO ORIGINAL: partidos-compactos-v2.js ----- */
/* QuiniFut: Partidos y escudos compactos V2 (09-12-2026).
 * 1 fila por encuentro en orden: No. | Escudo local | Local | Visitante | Escudo visitante.
 * No cambia los endpoints, ni el sistema de apuestas ni los datos de la base.
 * Mantiene los identificadores de vista previa que requieren uploadLogo/removeLogo.
 */
(() => {
  'use strict';
  if (!/^\/admin\/configuracion\/?$/.test(location.pathname)) return;
  // CSS integrado para no depender de otro archivo y evitar fallos de caché.
  if (!document.getElementById('qf-partidos-compactos-v2-style')) {
    const style = document.createElement('style');
    style.id = 'qf-partidos-compactos-v2-style';
    style.textContent = "/* Editor de partidos y escudos: una fila por encuentro */\n#editor .qf-match-scroll{overflow-x:auto;max-width:100%;border:1px solid #436477;border-radius:12px;background:#102238;scrollbar-width:thin}\n#editor .qf-match-table{width:100%;min-width:680px;border-collapse:collapse;table-layout:fixed;font-family:inherit}\n#editor .qf-match-table th{background:#214353;color:#e3f9fe;font-size:11px;padding:11px 6px;text-align:center;line-height:1.35}\n#editor .qf-match-table th:nth-child(1){width:70px}\n#editor .qf-match-table th:nth-child(2),#editor .qf-match-table th:nth-child(5){width:106px}\n#editor .qf-match-table td{padding:9px 6px;border-top:1px solid #385666;text-align:center;vertical-align:middle}\n#editor .qf-match-table tbody tr:nth-child(even){background:#183448}\n#editor .qf-match-table tbody tr.qf-wildcard-row{background:#244536}\n#editor .qf-match-number strong{display:block;color:#d5f235;font-size:16px}\n#editor .qf-match-number small{display:block;color:#d5f235;font-weight:900;font-size:9px;margin-top:4px}\n#editor .qf-match-table input[data-i]{width:100%;min-width:0;box-sizing:border-box;background:#f3f7f9;border:1px solid #a8bbc5;color:#102238;font-size:12px;padding:9px 7px;border-radius:7px;margin:0}\n#editor .qf-logo-cell{display:flex;align-items:center;flex-direction:column;gap:5px;min-width:0}\n#editor .qf-logo-preview{width:45px;height:45px;padding:3px;object-fit:contain;background:#fff;border-radius:7px;display:block;margin:0}\n#editor .qf-logo-actions{display:flex;align-items:center;gap:3px;justify-content:center}\n#editor .qf-logo-upload,#editor .qf-logo-remove{font-size:9px!important;font-weight:800;line-height:1.2;cursor:pointer;padding:5px 3px!important;border-radius:4px;border:1px solid #678092;background:#2b5064;color:#fff;white-space:nowrap;margin:0!important}\n#editor .qf-logo-upload{position:relative;overflow:hidden}\n#editor .qf-logo-upload input[type=file]{position:absolute;width:1px;height:1px;opacity:0;overflow:hidden;left:0;top:0;padding:0;border:0}\n#editor .qf-logo-upload:focus-within{outline:2px solid #d5f235;outline-offset:2px}\n#editor .qf-logo-remove{background:#53343b;border-color:#90666e}\n#editor .qf-match-help{color:#c4dce5;font-size:11px;line-height:1.5;margin:8px 0 12px}\n#editor .qf-match-scroll:focus-visible{outline:2px solid #d5f235;outline-offset:3px}\n@media(max-width:520px){#editor .qf-match-table{min-width:650px}#editor .qf-match-table td{padding:7px 4px}}\n";
    document.head.appendChild(style);
  }


  function create(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  function badgeLogo(team, index, side) {
    const cell = create('div', 'qf-logo-cell');
    const image = create('img', 'qf-logo-preview');
    image.id = `preview-${index}-${side}`; // ID requerido por uploadLogo / removeLogo originales.
    image.alt = `Escudo ${side === 'home' ? 'local' : 'visitante'} del encuentro ${index + 1}`;
    const logo = team[side + 'Logo'];
    if (logo) image.src = logo;
    else { image.style.opacity = '.32'; image.alt = 'Escudo sin cargar'; }
    cell.append(image);

    const controls = create('div', 'qf-logo-actions');
    const upload = create('label', 'qf-logo-upload', 'CAMBIAR');
    upload.title = 'Seleccionar escudo PNG, JPG o WebP';
    const file = document.createElement('input');
    file.type = 'file';
    file.accept = 'image/png,image/jpeg,image/webp';
    file.setAttribute('aria-label', `Cambiar escudo ${side === 'home' ? 'local' : 'visitante'} del encuentro ${index + 1}`);
    file.addEventListener('change', event => uploadLogo(event, index, side));
    upload.append(file);
    const remove = create('button', 'qf-logo-remove', 'QUITAR');
    remove.type = 'button';
    remove.title = 'Quitar escudo';
    remove.setAttribute('aria-label', `Quitar escudo ${side === 'home' ? 'local' : 'visitante'} del encuentro ${index + 1}`);
    remove.addEventListener('click', () => removeLogo(index, side));
    controls.append(upload, remove);
    cell.append(controls);
    return cell;
  }

  function installEditor() {
    const editor = document.getElementById('editor');
    if (!editor || editor.dataset.compactReady === '2' || !Array.isArray(cfg?.teams)) return;

    // Preservar los nombres pendientes de guardar antes de sustituir las tarjetas anteriores.
    const names = cfg.teams.map((team, index) => ({
      ...team,
      home: editor.querySelector(`[data-i="${index}"][data-k="home"]`)?.value ?? team.home,
      away: editor.querySelector(`[data-i="${index}"][data-k="away"]`)?.value ?? team.away
    }));
    const shell = create('div', 'qf-match-scroll');
    shell.tabIndex = 0;
    shell.setAttribute('role', 'region');
    shell.setAttribute('aria-label', 'Editor de partidos y escudos: desplazamiento horizontal');
    const table = create('table', 'qf-match-table');
    const head = create('thead');
    const rowHeader = create('tr');
    for (const label of ['Encuentros', 'Escudo local', 'Local', 'Visitante', 'Escudo visitante']) {
      rowHeader.append(create('th', '', label));
    }
    head.append(rowHeader);
    const body = create('tbody');
    for (const [index, team] of names.entries()) {
      const row = create('tr', index === names.length - 1 ? 'qf-wildcard-row' : '');
      const number = create('td', 'qf-match-number');
      number.append(create('strong', '', String(index + 1).padStart(2, '0')));
      if (index === names.length - 1) number.append(create('small', '', 'COMODÍN'));
      row.append(number);
      const homeLogo = create('td');homeLogo.append(badgeLogo(team, index, 'home'));row.append(homeLogo);
      const local = create('td');local.append(nameInput(team.home, index, 'home', 'Equipo local'));row.append(local);
      const away = create('td');away.append(nameInput(team.away, index, 'away', 'Equipo visitante'));row.append(away);
      const awayLogo = create('td');awayLogo.append(badgeLogo(team, index, 'away'));row.append(awayLogo);
      body.append(row);
    }
    table.append(head, body);shell.append(table);
    const help = create('p', 'qf-match-help', 'Una fila por encuentro. Pulsa CAMBIAR para subir el escudo o QUITAR para eliminarlo. Desplaza la tabla lateralmente en pantallas pequeñas. El último encuentro es el comodín.');
    editor.replaceChildren(help, shell);
    editor.dataset.compactReady = '2';
  }

  function nameInput(value, index, side, placeholder) {
    const input = document.createElement('input');
    input.type = 'text';
    input.maxLength = 80;
    input.required = true;
    input.value = value ?? '';
    input.placeholder = placeholder;
    input.dataset.i = String(index);
    input.dataset.k = side;
    input.setAttribute('aria-label', `${placeholder}, encuentro ${index + 1}`);
    return input;
  }

  // Se ejecuta después de que admin-accordion y guardar-general construyan su interfaz.
  const previousAdminRender = adminRender;
  adminRender = function (...args) {
    const result = previousAdminRender.apply(this, args);
    installEditor();
    return result;
  };
  installEditor();
})();

;
/* ----- MODULO ORIGINAL: partidos-ancho-v3.js ----- */
/*
 * QuiniFut - Ajuste de ancho del editor de Partidos y escudos V3.
 * Complemento del archivo partidos-compactos-v2.js.
 * No modifica funciones de registro, apuestas, cierre ni guardado.
 */
(() => {
  'use strict';
  if (!/^\/admin\/configuracion\/?$/.test(location.pathname)) return;

  document.documentElement.classList.add('qf-editor-wide');
  if (document.getElementById('qf-editor-wide-style-v3')) return;

  const style = document.createElement('style');
  style.id = 'qf-editor-wide-style-v3';
  style.textContent = `
    /* Solo se amplía Configuración; el panel de pagos y la página pública no cambian. */
    html.qf-editor-wide body > .wrap,
    html.qf-editor-wide .wrap {
      width: calc(100% - 18px) !important;
      max-width: 1180px !important;
      margin: 9px auto !important;
      padding: 4px !important;
    }
    html.qf-editor-wide #admin,
    html.qf-editor-wide #adminContent,
    html.qf-editor-wide #configOnlyPanel,
    html.qf-editor-wide #configOnlyPanel .qa-accordion,
    html.qf-editor-wide #configOnlyPanel .qa-accordion-content,
    html.qf-editor-wide #editor {
      min-width: 0;
      max-width: 100%;
      box-sizing: border-box;
    }
    html.qf-editor-wide #editor .qf-match-scroll {
      overflow-x: auto;
      width: 100%;
      max-width: 100%;
    }
    /* Elimina el mínimo anterior de 680 / 650 px. */
    html.qf-editor-wide #editor .qf-match-table {
      width: 100% !important;
      min-width: 0 !important;
      max-width: none;
      table-layout: fixed !important;
      border-collapse: collapse;
    }
    html.qf-editor-wide #editor .qf-match-table th,
    html.qf-editor-wide #editor .qf-match-table td {
      box-sizing: border-box;
      min-width: 0;
      overflow: hidden;
      padding: 8px 5px;
      text-align: center;
      vertical-align: middle;
    }
    html.qf-editor-wide #editor .qf-match-table th {
      font-size: 11px;
      line-height: 1.2;
      overflow-wrap: anywhere;
      white-space: normal;
    }
    html.qf-editor-wide #editor .qf-match-table th:nth-child(1) {width: 65px;}
    html.qf-editor-wide #editor .qf-match-table th:nth-child(2),
    html.qf-editor-wide #editor .qf-match-table th:nth-child(5) {width: 119px;}
    html.qf-editor-wide #editor .qf-match-table input[data-i] {
      box-sizing: border-box !important;
      display: block;
      width: 100% !important;
      min-width: 0 !important;
      max-width: 100%;
      margin: 0;
      padding: 8px 7px;
      font-size: 13px;
    }
    html.qf-editor-wide #editor .qf-logo-preview {
      width: 43px;
      height: 43px;
      max-width: 100%;
      object-fit: contain;
    }
    html.qf-editor-wide #editor .qf-logo-actions {
      display: flex;
      flex-wrap: nowrap;
      align-items: center;
      justify-content: center;
      gap: 3px;
      min-width: 0;
    }
    html.qf-editor-wide #editor .qf-logo-upload,
    html.qf-editor-wide #editor .qf-logo-remove {
      font-size: 9px !important;
      padding: 5px 3px !important;
      max-width: 100%;
    }
    html.qf-editor-wide #editor .qf-match-number strong {font-size: 15px;}

    /* Tabletas y ventanas medianas: los controles de escudos se apilan. */
    @media (max-width: 760px) {
      html.qf-editor-wide #admin {padding: 10px !important;}
      html.qf-editor-wide #configOnlyPanel .qa-accordion-content {padding: 10px 8px !important;}
      html.qf-editor-wide #editor .qf-match-table th:nth-child(1) {width: 44px;}
      html.qf-editor-wide #editor .qf-match-table th:nth-child(2),
      html.qf-editor-wide #editor .qf-match-table th:nth-child(5) {width: 77px;}
      html.qf-editor-wide #editor .qf-match-table td {padding: 7px 3px;}
      html.qf-editor-wide #editor .qf-match-table th {padding: 8px 3px;font-size: 9px;}
      html.qf-editor-wide #editor .qf-logo-actions {flex-direction: column;gap: 3px;width: 100%;}
      html.qf-editor-wide #editor .qf-logo-upload,
      html.qf-editor-wide #editor .qf-logo-remove {
        display: block;
        width: 100%;
        font-size: 8px !important;
        line-height: 1.1;
        padding: 4px 1px !important;
        text-align: center;
        box-sizing: border-box;
      }
      html.qf-editor-wide #editor .qf-match-table input[data-i] {font-size: 11px;padding: 8px 4px;}
      html.qf-editor-wide #editor .qf-logo-preview {width: 36px;height: 36px;padding: 2px;}
    }

    /* Teléfonos: siguen siendo cinco columnas visibles en una fila. */
    @media (max-width: 520px) {
      html.qf-editor-wide .wrap {width: calc(100% - 8px) !important;margin: 4px auto !important;padding: 2px !important;}
      html.qf-editor-wide #admin {padding: 6px !important;}
      html.qf-editor-wide #configOnlyPanel .qa-accordion-content {padding: 7px 5px !important;}
      html.qf-editor-wide #editor .qf-match-table th:nth-child(1) {width: 31px;}
      html.qf-editor-wide #editor .qf-match-table th:nth-child(2),
      html.qf-editor-wide #editor .qf-match-table th:nth-child(5) {width: 54px;}
      html.qf-editor-wide #editor .qf-match-table th {font-size: 8px;line-height: 1.12;padding: 8px 1px;}
      html.qf-editor-wide #editor .qf-match-table td {padding: 6px 1px;}
      html.qf-editor-wide #editor .qf-match-table input[data-i] {font-size: 10px;padding: 7px 2px;border-radius: 4px;}
      html.qf-editor-wide #editor .qf-logo-preview {width: 30px;height: 30px;padding: 1px;}
      html.qf-editor-wide #editor .qf-logo-cell {gap: 4px;}
      html.qf-editor-wide #editor .qf-logo-actions {gap: 2px;}
      html.qf-editor-wide #editor .qf-logo-upload,
      html.qf-editor-wide #editor .qf-logo-remove {font-size: 7px !important;padding: 4px 0 !important;letter-spacing: -.15px;}
      html.qf-editor-wide #editor .qf-match-number strong {font-size: 11px;}
      html.qf-editor-wide #editor .qf-match-number small {font-size: 6px;letter-spacing: -.25px;overflow-wrap: anywhere;}
    }
    @media (max-width: 350px) {
      html.qf-editor-wide #editor .qf-match-table th:nth-child(1) {width: 26px;}
      html.qf-editor-wide #editor .qf-match-table th:nth-child(2),
      html.qf-editor-wide #editor .qf-match-table th:nth-child(5) {width: 47px;}
      html.qf-editor-wide #editor .qf-match-table input[data-i] {font-size: 9px;}
      html.qf-editor-wide #editor .qf-logo-upload,
      html.qf-editor-wide #editor .qf-logo-remove {font-size: 6px !important;}
    }
  `;
  // Se agrega después del CSS de V2 para que estos ajustes prevalezcan.
  document.head.appendChild(style);
})();

;
