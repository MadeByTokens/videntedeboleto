import Quagga from '@ericblade/quagga2';
import JsBarcode from 'jsbarcode';
import './style.css';
import { 
    parseBoletoBancario, 
    parseBoletoArrecadacao, 
    processRawBarcode, 
    verificarReversibilidade,
    BANKS,
    ARRECADACAO_SEGMENTS
} from './boleto.js';

document.addEventListener('DOMContentLoaded', () => {
    // Attach Listeners
    document.getElementById('btnAnalisar').addEventListener('click', analisarBoleto);
    document.getElementById('btnScan').addEventListener('click', startScan);
    document.getElementById('btnStopScan').addEventListener('click', stopScan);
    document.getElementById('btnHelp').addEventListener('click', toggleHelp);
    document.getElementById('btnCloseHelp').addEventListener('click', toggleHelp);
    document.getElementById('barcode-overlay').addEventListener('click', closeBarcodeOverlay);
    
    window.onclick = function(event) {
        const modal = document.getElementById("helpModal");
        if (event.target == modal) {
            modal.style.display = "none";
        }
    }
});

function analisarBoleto() {
    const input = document.getElementById('inputBoleto');
    let linha = input.value.replace(/[^0-9]/g, '');
    const divRes = document.getElementById('resultado');
    
    divRes.innerHTML = '';
    divRes.style.display = 'block';

    if (linha.length !== 47 && linha.length !== 48 && linha.length !== 44) {
        alert("A linha digitável deve ter 47 (Bancário) ou 48 (Arrecadação) dígitos numéricos.");
        return;
    }

    try {
        let result;
        if (linha.length === 47) {
            result = parseBoletoBancario(linha);
            if (result.status === 'valid' && result.barCode) {
                const reversibility = verificarReversibilidade(result.barCode, linha);
                result.reversibility = reversibility;
            }
        } else if (linha.length === 44) {
             result = processRawBarcode(linha);
        } else {
            result = parseBoletoArrecadacao(linha);
        }
        renderResult(result);
    } catch (e) {
        renderResult({ 
            status: 'error', 
            message: e.message 
        });
    }
}

function renderResult(data) {
    const divRes = document.getElementById('resultado');
    let html = '';

    if (data.status === 'valid') {
        html += `<div class="label">Status</div><div class="value valid">✅ Válido</div>`;
    } else if (data.status === 'invalid') {
        html += `<div class="label">Status</div><div class="value invalid">❌ Inválido: ${data.error}</div>`;
    } else {
        html += `<div class="label">Status</div><div class="value invalid">⚠️ Erro: ${data.message}</div>`;
    }

    if (data.originalLinha) {
         html += `<div class="label">Entrada (Linha Digitável)</div><div class="value" style="font-size: 14px; color: #666;">${data.originalLinha}</div>`;
    }

    if (data.banco) html += `<div class="label">Banco/Emissor</div><div class="value">${data.banco}</div>`;
    if (data.valor) html += `<div class="label">Valor</div><div class="value">${data.valor}</div>`;
    if (data.vencimento) html += `<div class="label">Vencimento</div><div class="value">${data.vencimento}</div>`;
    if (data.segmento) html += `<div class="label">Segmento</div><div class="value">${data.segmento}</div>`;

    if (data.breakdown) {
        html += `<hr style="margin: 15px 0; border: 0; border-top: 1px solid #eee;">`;
        html += `<div class="label" style="color:#333">Composição da Linha Digitável:</div>`;
        html += `<div class="info" style="font-family: monospace; background: #fff; border: 1px solid #ddd;">`;
        data.breakdown.forEach(item => {
            html += `<div><strong>${item.label}:</strong> ${item.value}</div>`;
        });
        html += `</div>`;
    }

    if (data.details) {
        html += `<hr style="margin: 15px 0; border: 0; border-top: 1px solid #eee;">`;
        html += `<div class="label" style="color:#333">Exploração do Campo Livre:</div>`;
        for (const [key, value] of Object.entries(data.details)) {
            html += `<div class="label">${formatLabel(key)}</div><div class="value">${value}</div>`;
        }
    }
    
    if (data.barCode) {
         html += `<hr style="margin: 15px 0; border: 0; border-top: 1px solid #eee;">`;
         html += `<div class="info" style="word-break: break-all; background-color: #e3f2fd; border-color: #2196f3; color: #0d47a1;">
            <strong>Código de Barras (44 dígitos):</strong><br>
            <span style="font-size: 1.2em; letter-spacing: 1px;">${data.barCode}</span>
            <div style="font-size: 0.85em; margin-top: 8px; color: #1565c0; text-align: justify; line-height: 1.4;">
                <strong>Por que é diferente?</strong> A <em>Linha Digitável</em> (que você colou) é uma representação formatada do <em>Código de Barras</em> para facilitar a digitação manual, contendo dígitos verificadores extras para cada bloco. Já o Código de Barras é a sequência numérica real lida pelos scanners.
            </div>
         </div>`;
         
         if (data.reversibility === true) {
             html += `<div style="color: green; font-size: 0.9em; margin-top: 5px; font-weight: bold;">✅ Verificação de Integridade: O código de barras gerado é 100% compatível com a linha digitável informada.</div>`;
         } else if (data.reversibility === false) {
             html += `<div style="color: red; font-size: 0.9em; margin-top: 5px; font-weight: bold;">❌ Erro de Integridade: A reconstrução falhou ao validar os dados.</div>`;
         }

         html += `<div style="text-align: center; margin-top: 20px; padding: 10px; background: white; border: 1px solid #ddd;" id="barcode-container-div" title="Clique para ampliar">
                    <div class="label" style="margin-bottom:10px;">Visualização do Código de Barras (Clique para Ampliar)</div>
                    <svg id="barcode-svg"></svg>
                  </div>`;
        
         setTimeout(() => {
             try {
                JsBarcode("#barcode-svg", data.barCode, {
                    format: "ITF",
                    lineColor: "#000",
                    width: 2,
                    height: 50,
                    displayValue: true,
                    fontSize: 14,
                    marginTop: 10
                });
                
                document.getElementById('barcode-container-div').onclick = () => openBarcodeOverlay(data.barCode);
                
             } catch (e) {
                 console.error("Erro ao gerar imagem", e);
             }
         }, 100);
    }

    divRes.innerHTML = html;
}

function openBarcodeOverlay(code) {
    document.getElementById('barcode-overlay').style.display = 'flex';
    JsBarcode("#barcode-fullscreen", code, {
        format: "ITF",
        lineColor: "#000",
        width: 3,
        height: 100,
        displayValue: true,
        fontSize: 20,
        marginTop: 20
    });
}

function closeBarcodeOverlay() {
    document.getElementById('barcode-overlay').style.display = 'none';
}

function formatLabel(key) {
    return key.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase());
}

function startScan() {
    const container = document.getElementById('camera-container');
    container.style.display = 'block';
    
    Quagga.init({
        inputStream : {
            name : "Live",
            type : "LiveStream",
            target: document.querySelector('#interactive'),
            constraints: {
                facingMode: "environment",
                width: { min: 640 },
                height: { min: 480 },
                aspectRatio: { min: 1, max: 2 }
            }
        },
        decoder : {
            readers : ["i2of5_reader"]
        },
        locate: true
    }, function(err) {
        if (err) {
            console.log(err);
            alert("Erro ao iniciar a câmera: " + err);
            return;
        }
        console.log("Initialization finished. Ready to start");
        Quagga.start();
    });

    Quagga.onDetected(function(result) {
        const code = result.codeResult.code;
        if (code.length === 44) {
            document.getElementById('inputBoleto').value = code;
            stopScan();
            analisarBoleto();
        }
    });
}

function stopScan() {
    Quagga.stop();
    document.getElementById('camera-container').style.display = 'none';
}

function toggleHelp() {
    const modal = document.getElementById("helpModal");
    if (modal.style.display === "block") {
        modal.style.display = "none";
    } else {
        modal.style.display = "block";
    }
}
