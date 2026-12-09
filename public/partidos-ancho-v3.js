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
