document.addEventListener('DOMContentLoaded', () => {
    const fileInput = document.getElementById('file-input');
    const exportExcelButton = document.getElementById('export-excel-button');
    const exportPdfButton = document.getElementById('export-pdf-button');
    const linesInput = document.getElementById('lines-input');
    const tableInput = document.getElementById('table-input');
    const postoInput = document.getElementById('posto-input');
    const linesFilter = document.getElementById('lines-filter');
    const tableFilter = document.getElementById('table-filter');
    const passagemFilter = document.getElementById('passagem-filter');
    const postoFilter = document.getElementById('posto-filter');
    const selectAllLinesBtn = document.getElementById('select-all-lines');
    const selectAllTablesBtn = document.getElementById('select-all-tables');
    const selectAllPassagensBtn = document.getElementById('select-all-passagens');
    const selectAllPostosBtn = document.getElementById('select-all-postos');
    const selectedFiltersDisplay = document.getElementById('selected-filters-display');
    const dataTableBody = document.getElementById('data-table-body');
    const loadingMessage = document.getElementById('loading-message');
    const themeToggleButton = document.getElementById('theme-toggle');
    const clearDataButton = document.getElementById('clear-data-button');
    const filterSection = document.getElementById('filter-section');
    const startTimeFilter = document.getElementById('start-time-filter');
    const endTimeFilter = document.getElementById('end-time-filter');
    const colPostoChegada = document.getElementById('col-posto-chegada');

    let allData = [];
    let updateInterval;

    // Tipos de passagem sem o código '1'
    const traducaoPassagem = {
        '2': 'L', '3': 'R', '4': 'E',
        '5': 'P', '6': 'EX', '7': 'EXS', '8': 'T.O'
    };
    const tiposComChegada = ['2', '3', '5', '8'];
    const todosTiposPassagem = ['2', '3', '4', '5', '6', '7', '8'];

    let sortColumn = 'GOP_PDH_HORARIO_INICIO';
    let sortAsc = true;

    function normalizarHora(valor) {
        const str = String(valor || '').trim();
        const match = str.match(/(\d{1,2}):(\d{2})(?::\d{2})?/);
        if (!match) return '';
        const hh = match[1].padStart(2, '0');
        const mm = match[2];
        return `${hh}:${mm}`;
    }

    function verificaExibeColunaChegada(dados) {
        const temTipoChegada = dados.some(item => tiposComChegada.includes(String(item.TipoPassagem).trim()));
        colPostoChegada.style.display = temTipoChegada ? '' : 'none';
    }

    function getTableExportData() {
        const rows = Array.from(dataTableBody.querySelectorAll('tr'));
        const temChegadaVisivel = colPostoChegada.style.display !== 'none';

        return rows.map(tr => {
            const cells = tr.querySelectorAll('td');
            const vIn = tr.querySelector('.v-input');
            const tIn = tr.querySelector('.t-input');
            const oIn = tr.querySelector('.obs-input');

            const idxInicio = temChegadaVisivel ? 6 : 5;
            let inicioText = (cells[idxInicio]?.innerText || '').split('\n')[0].trim();
            inicioText = inicioText.replace('(Atraso)', '').replace('(Adiantamento)', '').trim();

            const dado = {
                "Linha": cells[0]?.innerText || '',
                "Tabela": cells[1]?.innerText || '',
                "Empresa": cells[2]?.innerText || '',
                "Passagem": cells[3]?.innerText || '',
                "Posto Inicial": cells[4]?.innerText || ''
            };

            if (temChegadaVisivel) {
                dado["Posto Chegada"] = cells[5]?.innerText || '';
            }

            dado["Início"] = inicioText;
            dado["Veículo"] = vIn ? vIn.value : '';
            dado["Horário Real"] = tIn ? tIn.value : '';
            dado["Observações"] = oIn ? oIn.value : '';

            return dado;
        });
    }

    exportExcelButton.addEventListener('click', () => {
        const data = getTableExportData();
        if (data.length === 0) {
            alert('Não há dados visíveis para exportar.');
            return;
        }
        const ws = XLSX.utils.json_to_sheet(data);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Programação");
        XLSX.writeFile(wb, "programacao_diaria.xlsx");
    });

    exportPdfButton.addEventListener('click', () => {
        const data = getTableExportData();
        if (data.length === 0) {
            alert('Não há dados visíveis para exportar.');
            return;
        }
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF('landscape');

        let columns = ["Linha", "Tabela", "Empresa", "Passagem", "Posto Inicial"];
        if (colPostoChegada.style.display !== 'none') columns.push("Posto Chegada");
        columns.push("Início", "Veículo", "Horário Real", "Observações");

        const rows = data.map(item => Object.values(item));
        doc.text("Consulta de Programação Diária", 14, 15);
        doc.autoTable({
            startY: 20,
            head: [columns],
            body: rows,
            theme: 'grid',
            styles: { fontSize: 8 },
            headStyles: { fillColor: [192, 41, 43] }
        });
        doc.save("programacao_diaria.pdf");
    });

    fileInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;
        loadingMessage.style.display = 'block';
        const reader = new FileReader();
        reader.onload = (evt) => {
            try {
                const data = new Uint8Array(evt.target.result);
                const workbook = XLSX.read(data, { type: 'array', raw: false });
                const json = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]], { defval: '' });

                allData = json
                    .map((row, idx) => {
                        const codOriginal = String(row.GOP_PDH_COD_PASSAGEM_INICIAL || '').trim();
                        if (codOriginal === '1') return null;

                        const horaInicio = normalizarHora(row.GOP_PDH_HORARIO_INICIO);
                        if (!horaInicio) return null;

                        let TipoPassagemExibicao = codOriginal;
                        if (/^[2-8]$/.test(codOriginal)) {
                            TipoPassagemExibicao = `${codOriginal} - ${traducaoPassagem[codOriginal] || codOriginal}`;
                        }

                        return {
                            id: idx,
                            Linha: String(row.GOP_PDH_LINHA || '').trim(),
                            Tabela: String(row.GOP_PDH_TABELA || '').trim(),
                            Empresa: String(row.GOP_PDH_EMPRESA || '').trim(),
                            PostoControle: String(row.GOP_PDH_POSTO_CONTROLE_INICIAL || '').trim(),
                            PostoChegada: String(row.GOP_PDH_POSTO_CONTROLE_FINAL || '').trim(),
                            GOP_PDH_HORARIO_INICIO: horaInicio,
                            TipoPassagem: codOriginal,
                            TipoPassagemExibicao: TipoPassagemExibicao
                        };
                    })
                    .filter(Boolean);

                if (allData.length === 0) {
                    alert('Nenhuma linha válida encontrada no arquivo. Confira as colunas e os horários.');
                    loadingMessage.style.display = 'none';
                    return;
                }

                localStorage.setItem('gistFileData', JSON.stringify(allData));
                localStorage.removeItem('gistFilterState');
                window.location.reload();
            } catch (err) {
                console.error(err);
                alert('Erro ao processar o arquivo. Verifique o formato.');
                loadingMessage.style.display = 'none';
            }
        };
        reader.readAsArrayBuffer(file);
    });

    function sortData(data) {
        return [...data].sort((a, b) => {
            let valA, valB;
            if (sortColumn === 'Linha') {
                valA = String(a.Linha);
                valB = String(b.Linha);
                return sortAsc
                    ? valA.localeCompare(valB, undefined, { numeric: true })
                    : valB.localeCompare(valA, undefined, { numeric: true });
            } else if (sortColumn === 'PostoControle') {
                valA = String(a.PostoControle);
                valB = String(b.PostoControle);
                return sortAsc
                    ? valA.localeCompare(valB, undefined, { numeric: true })
                    : valB.localeCompare(valA, undefined, { numeric: true });
            } else if (sortColumn === 'GOP_PDH_HORARIO_INICIO') {
                valA = String(a.GOP_PDH_HORARIO_INICIO);
                valB = String(b.GOP_PDH_HORARIO_INICIO);
                return sortAsc ? valA.localeCompare(valB) : valB.localeCompare(valA);
            }
            return 0;
        });
    }

    function checkTime(itemId, scheduledTimeStr) {
        const realTimeInput = document.getElementById(`real-time-${itemId}`);
        const veiculoInput = document.getElementById(`veiculo-${itemId}`);
        const lostMessageSpan = document.getElementById(`lost-msg-${itemId}`);
        if (!lostMessageSpan || !realTimeInput.value) return;
        if (!veiculoInput.value || veiculoInput.value.length !== 5) {
            alert('Insira um veículo de 5 dígitos.');
            realTimeInput.value = '';
            return;
        }
        const [hPrev, mPrev] = scheduledTimeStr.split(':').map(Number);
        const [hReal, mReal] = realTimeInput.value.split(':').map(Number);
        const diff = (hReal * 60 + mReal) - (hPrev * 60 + mPrev);
        lostMessageSpan.style.display = 'inline';
        if (diff > 10) {
            lostMessageSpan.innerText = `(Atraso)`;
            lostMessageSpan.className = 'lost-entry lost-atraso';
        } else if (diff < -10) {
            lostMessageSpan.innerText = `(Adiantamento)`;
            lostMessageSpan.className = 'lost-entry lost-adiantamento';
        } else {
            lostMessageSpan.style.display = 'none';
        }
    }

    function atualizarBotaoTema() {
        const isDark = document.body.classList.contains('dark-mode');
        themeToggleButton.textContent = isDark ? 'Alternar Tema 🌙' : 'Alternar Tema ☀️';
    }

    function initializeApp() {
        const currentTheme = localStorage.getItem('theme');
        document.body.classList.toggle('dark-mode', currentTheme === 'dark');
        atualizarBotaoTema();

        const savedData = localStorage.getItem('gistFileData');
        if (savedData) {
            allData = JSON.parse(savedData).filter(item => String(item.TipoPassagem).trim() !== '1');
            filterSection.style.display = 'flex';
            populateFilters(allData);
            loadFilterState();
            updateSelectedFiltersDisplay();
            verificaExibeColunaChegada(allData);
            renderTable(allData);
        }
    }

    function populateFilters(data) {
        const fillDinamico = (el, key) => {
            const items = [...new Set(data.map(item => String(item[key]).trim()))]
                .filter(Boolean)
                .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
            el.innerHTML = '';
            items.forEach(val => {
                const opt = document.createElement('option');
                opt.value = val;
                opt.textContent = val;
                el.appendChild(opt);
            });
        };

        passagemFilter.innerHTML = '';
        todosTiposPassagem.forEach(cod => {
            const opt = document.createElement('option');
            opt.value = cod;
            opt.textContent = `${cod} - ${traducaoPassagem[cod]}`;
            passagemFilter.appendChild(opt);
        });

        fillDinamico(linesFilter, 'Linha');
        fillDinamico(tableFilter, 'Tabela');
        fillDinamico(postoFilter, 'PostoControle');
    }

    function setupQuickSearch(inputEl, filterEl) {
        inputEl.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                const val = inputEl.value.trim();
                if (val) {
                    const found = Array.from(filterEl.options).find(opt => opt.value.toLowerCase() === val.toLowerCase());
                    if (found) {
                        found.selected = true;
                        filterEl.dispatchEvent(new Event('change'));
                    } else {
                        alert(`"${val}" não encontrado.`);
                    }
                    inputEl.value = '';
                }
            }
        });
    }

    setupQuickSearch(linesInput, linesFilter);
    setupQuickSearch(tableInput, tableFilter);
    setupQuickSearch(postoInput, postoFilter);

    function handleToggleAll(filterEl) {
        const options = Array.from(filterEl.options);
        const allSelected = options.every(opt => opt.selected);
        options.forEach(opt => {
            opt.selected = !allSelected;
        });
        filterEl.dispatchEvent(new Event('change'));
    }

    [linesFilter, tableFilter, passagemFilter, postoFilter].forEach(el => {
        el.addEventListener('change', () => {
            updateSelectedFiltersDisplay();
            renderTable(allData);
            saveFilterState();
            verificaExibeColunaChegada(allData);
        });
    });

    selectAllLinesBtn.addEventListener('click', () => handleToggleAll(linesFilter));
    selectAllTablesBtn.addEventListener('click', () => handleToggleAll(tableFilter));
    selectAllPassagensBtn.addEventListener('click', () => handleToggleAll(passagemFilter));
    selectAllPostosBtn.addEventListener('click', () => handleToggleAll(postoFilter));
    startTimeFilter.addEventListener('input', () => { renderTable(allData); saveFilterState(); });
    endTimeFilter.addEventListener('input', () => { renderTable(allData); saveFilterState(); });

    document.querySelectorAll('.sortable-header').forEach(header => {
        header.addEventListener('click', () => {
            const col = header.dataset.sort;
            sortAsc = sortColumn === col ? !sortAsc : true;
            sortColumn = col;
            document.querySelectorAll('.sort-indicator').forEach(ind => {
                ind.textContent = '';
            });
            header.querySelector('.sort-indicator').textContent = sortAsc ? ' ↑' : ' ↓';
            renderTable(allData);
        });
    });

    themeToggleButton.addEventListener('click', () => {
        document.body.classList.toggle('dark-mode');
        const isDark = document.body.classList.contains('dark-mode');
        localStorage.setItem('theme', isDark ? 'dark' : 'light');
        atualizarBotaoTema();
    });

    clearDataButton.addEventListener('click', () => {
        if (confirm('Limpar TODOS os dados, filtros e anotações salvas?')) {
            const temaAtual = localStorage.getItem('theme');
            localStorage.clear();
            if (temaAtual) localStorage.setItem('theme', temaAtual);
            allData = [];
            dataTableBody.innerHTML = '';
            selectedFiltersDisplay.innerHTML = '';
            filterSection.style.display = 'none';
            colPostoChegada.style.display = 'none';
            fileInput.value = '';
            linesFilter.innerHTML = '';
            tableFilter.innerHTML = '';
            passagemFilter.innerHTML = '';
            postoFilter.innerHTML = '';
            startTimeFilter.value = '';
            endTimeFilter.value = '';
            alert('Todos os dados foram removidos completamente!');
        }
    });

    function updateSelectedFiltersDisplay() {
        selectedFiltersDisplay.innerHTML = '';
        const createTags = (filterEl, label) => {
            Array.from(filterEl.selectedOptions).forEach(opt => {
                const tag = document.createElement('span');
                tag.className = 'selected-line-tag';
                tag.innerHTML = `${label}: ${opt.textContent || opt.value} <span class="remove-tag">&times;</span>`;
                tag.querySelector('.remove-tag').onclick = () => {
                    opt.selected = false;
                    filterEl.dispatchEvent(new Event('change'));
                };
                selectedFiltersDisplay.appendChild(tag);
            });
        };
        createTags(linesFilter, 'L');
        createTags(tableFilter, 'T');
        createTags(passagemFilter, 'TP');
        createTags(postoFilter, 'P');
    }

    function renderTable(data) {
        dataTableBody.innerHTML = '';
        const selLines = Array.from(linesFilter.selectedOptions).map(o => String(o.value).trim());
        const selTables = Array.from(tableFilter.selectedOptions).map(o => String(o.value).trim());
        const selPassagens = Array.from(passagemFilter.selectedOptions).map(o => String(o.value).trim());
        const selPostos = Array.from(postoFilter.selectedOptions).map(o => String(o.value).trim());

        const filtered = data.filter(item => {
            const itemLinha = String(item.Linha).trim();
            const itemTabela = String(item.Tabela).trim();
            const itemTipo = String(item.TipoPassagem).trim();
            const itemPosto = String(item.PostoControle).trim();

            return (selLines.length === 0 || selLines.includes(itemLinha)) &&
                   (selTables.length === 0 || selTables.includes(itemTabela)) &&
                   (selPassagens.length === 0 || selPassagens.includes(itemTipo)) &&
                   (selPostos.length === 0 || selPostos.includes(itemPosto)) &&
                   (!startTimeFilter.value || item.GOP_PDH_HORARIO_INICIO >= startTimeFilter.value) &&
                   (!endTimeFilter.value || item.GOP_PDH_HORARIO_INICIO <= endTimeFilter.value);
        });

        const sortedData = sortData(filtered);
        const inputs = JSON.parse(localStorage.getItem('gistUserInputs')) || {};

        sortedData.forEach((item) => {
            const tr = document.createElement('tr');
            const val = inputs[item.id] || { veiculo: '', realTime: '', observacao: '' };
            const exibeChegada = tiposComChegada.includes(String(item.TipoPassagem).trim());

            let colunas = `
                <td>${item.Linha}</td>
                <td>${item.Tabela}</td>
                <td>${item.Empresa}</td>
                <td>${item.TipoPassagemExibicao}</td>
                <td>${item.PostoControle}</td>`;

            if (exibeChegada) colunas += `<td>${item.PostoChegada}</td>`;

            colunas += `
                <td>${item.GOP_PDH_HORARIO_INICIO} <span class="passed-time-dot" data-schedule-time="${item.GOP_PDH_HORARIO_INICIO}" data-item-id="${item.id}"></span><span id="lost-msg-${item.id}" class="lost-entry"></span></td>
                <td><input type="text" maxlength="5" id="veiculo-${item.id}" value="${val.veiculo || ''}" class="v-input table-input"></td>
                <td><input type="time" id="real-time-${item.id}" value="${val.realTime || ''}" class="t-input table-input"></td>
                <td><input type="text" id="obs-${item.id}" value="${val.observacao || ''}" class="obs-input table-input" placeholder="Obs..."></td>`;

            tr.innerHTML = colunas;
            dataTableBody.appendChild(tr);

            const vIn = tr.querySelector(`#veiculo-${item.id}`);
            const rIn = tr.querySelector(`#real-time-${item.id}`);
            const oIn = tr.querySelector(`#obs-${item.id}`);

            vIn.addEventListener('keydown', e => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    rIn.focus();
                }
            });
            rIn.addEventListener('keydown', e => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    oIn.focus();
                }
            });
            oIn.addEventListener('keydown', e => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    const nextRow = tr.nextElementSibling;
                    if (nextRow) nextRow.querySelector('.v-input')?.focus();
                }
            });

            const updateRow = () => {
                inputs[item.id] = { veiculo: vIn.value, realTime: rIn.value, observacao: oIn.value };
                localStorage.setItem('gistUserInputs', JSON.stringify(inputs));
                checkTime(item.id, item.GOP_PDH_HORARIO_INICIO);
                updatePassedTimes();
            };
            vIn.oninput = rIn.onchange = oIn.oninput = updateRow;
            if (val.realTime) checkTime(item.id, item.GOP_PDH_HORARIO_INICIO);
        });
        updatePassedTimes();
    }

    function saveFilterState() {
        const state = {
            lines: Array.from(linesFilter.selectedOptions).map(o => String(o.value).trim()),
            tables: Array.from(tableFilter.selectedOptions).map(o => String(o.value).trim()),
            passagens: Array.from(passagemFilter.selectedOptions).map(o => String(o.value).trim()),
            postos: Array.from(postoFilter.selectedOptions).map(o => String(o.value).trim()),
            start: startTimeFilter.value,
            end: endTimeFilter.value
        };
        localStorage.setItem('gistFilterState', JSON.stringify(state));
    }

    function loadFilterState() {
        const state = JSON.parse(localStorage.getItem('gistFilterState'));
        if (!state) return;
        const apply = (el, vals) => Array.from(el.options).forEach(o => {
            o.selected = vals.includes(String(o.value).trim());
        });
        apply(linesFilter, state.lines || []);
        apply(tableFilter, state.tables || []);
        apply(passagemFilter, state.passagens || []);
        apply(postoFilter, state.postos || []);
        startTimeFilter.value = state.start || '';
        endTimeFilter.value = state.end || '';
    }

    function updatePassedTimes() {
        const now = new Date();
        const cur = now.getHours() * 60 + now.getMinutes();
        document.querySelectorAll('.passed-time-dot').forEach(dot => {
            const itemId = dot.dataset.itemId;
            const rIn = document.getElementById(`real-time-${itemId}`);
            const [h, m] = dot.dataset.scheduleTime.split(':').map(Number);
            dot.classList.toggle('visible', (h * 60 + m) < cur && (!rIn || rIn.value === ""));
        });
    }

    initializeApp();
    if (updateInterval) clearInterval(updateInterval);
    updateInterval = setInterval(updatePassedTimes, 30000);
});
