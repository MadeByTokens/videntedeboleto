
export const BANKS = {
    '001': 'Banco do Brasil',
    '003': 'Banco da Amazônia',
    '004': 'Banco do Nordeste',
    '033': 'Santander',
    '104': 'Caixa Econômica Federal',
    '237': 'Bradesco',
    '341': 'Itaú',
    '399': 'HSBC',
    '422': 'Banco Safra',
    '453': 'Banco Rural',
    '633': 'Banco Rendimento',
    '652': 'Itaú Unibanco',
    '745': 'Citibank',
    '756': 'Sicoob',
    '748': 'Sicredi',
    '999': 'Banco Imaginário (John Doe)'
};

export const ARRECADACAO_SEGMENTS = {
    '1': 'Prefeituras/Tributos',
    '2': 'Saneamento (Água/Esgoto)',
    '3': 'Energia Elétrica/Gás',
    '4': 'Telecomunicações',
    '5': 'Órgãos Governamentais',
    '6': 'Carnes e Assemelhados',
    '7': 'Multas de Trânsito',
    '9': 'Uso Exclusivo do Banco'
};

export function parseBoletoBancario(linha) {
    const campo1 = linha.substring(0, 9);
    const dv1 = linha.substring(9, 10);
    const campo2 = linha.substring(10, 20);
    const dv2 = linha.substring(20, 21);
    const campo3 = linha.substring(21, 31);
    const dv3 = linha.substring(31, 32);
    const dvGeral = linha.substring(32, 33); // K
    const fator = linha.substring(33, 37); // UUUU
    const valorStr = linha.substring(37); // VVV...

    if (modulo10(campo1) != dv1 || modulo10(campo2) != dv2 || modulo10(campo3) != dv3) {
        return { status: 'invalid', error: 'Dígitos verificadores dos blocos incorretos.' };
    }

    const bancoCode = linha.substring(0, 3);
    const moeda = linha.substring(3, 4);
    
    const valor = parseFloat(valorStr) / 100;
    const dataVencimento = calculateDate(fator);

    const clPart1 = campo1.substring(4, 9);
    const clPart2 = campo2;
    const clPart3 = campo3;
    const campoLivre = clPart1 + clPart2 + clPart3;
    
    const barCodeNoDV = bancoCode + moeda + fator + valorStr + campoLivre;
    const calculatedDV = modulo11(barCodeNoDV);
    
    const details = parseCampoLivre(bancoCode, campoLivre);

    const breakdown = [
        { label: 'Banco e Identificação', value: `${campo1.substring(0,5)}.${campo1.substring(5)} + [${dv1}]` },
        { label: 'Dados Bancários 1', value: `${campo2.substring(0,5)}.${campo2.substring(5)} + [${dv2}]` },
        { label: 'Dados Bancários 2', value: `${campo3.substring(0,5)}.${campo3.substring(5)} + [${dv3}]` },
        { label: 'DV Geral', value: `[${dvGeral}]` },
        { label: 'Fator e Valor', value: `${fator} + ${valorStr}` }
    ];

    return {
        status: 'valid',
        originalLinha: linha,
        banco: `${bancoCode} - ${BANKS[bancoCode] || 'Desconhecido'}`,
        valor: valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }),
        vencimento: dataVencimento ? dataVencimento.toLocaleDateString('pt-BR') : 'Contra Apresentação',
        barCode: barCodeNoDV.substring(0, 4) + calculatedDV + barCodeNoDV.substring(4),
        details: details,
        breakdown: breakdown
    };
}

export function parseCampoLivre(banco, cl) {
    const d = {};
    if (banco === '001') { 
        if (cl.startsWith('000000')) {
            d.convenio = cl.substring(6, 13);
            d.nossoNumero = cl.substring(13, 23);
            d.carteira = cl.substring(23, 25);
        } else {
             d.convenio = cl.substring(0, 6);
             d.nossoNumero = cl.substring(6, 11);
             d.agencia = cl.substring(11, 15);
             d.conta = cl.substring(15, 23);
             d.carteira = cl.substring(23, 25);
        }
    }
    else if (banco === '237') {
        d.agencia = cl.substring(0, 4);
        d.carteira = cl.substring(4, 6);
        d.nossoNumero = cl.substring(6, 17);
        d.conta = cl.substring(17, 24);
    }
    else if (banco === '341') {
        d.carteira = cl.substring(0, 3);
        d.nossoNumero = `${cl.substring(3, 11)}-${cl.substring(11, 12)}`;
        d.agencia = cl.substring(12, 16);
        d.conta = `${cl.substring(16, 21)}-${cl.substring(21, 22)}`;
    }
    else if (banco === '033') {
        d.cedente = cl.substring(1, 8);
        d.nossoNumero = cl.substring(8, 21);
        d.ios = cl.substring(21, 22);
        d.carteira = cl.substring(22, 25);
    }
    else if (banco === '104') {
        d.nossoNumero = cl.substring(0, 15);
    } else {
        d.campoLivreRaw = cl;
    }
    return d;
}

export function parseBoletoArrecadacao(linha) {
    const b1 = linha.substring(0, 12);
    const b2 = linha.substring(12, 24);
    const b3 = linha.substring(24, 36);
    const b4 = linha.substring(36, 48);
    
    const idRef = parseInt(linha[2]);
    let isValid = false;
    let modAlg = "";
    
    if (idRef === 6 || idRef === 7) {
        modAlg = "Modulo 10";
        isValid = validateBlock(b1, modulo10) && validateBlock(b2, modulo10) && validateBlock(b3, modulo10) && validateBlock(b4, modulo10);
    } else if (idRef === 8 || idRef === 9) {
        modAlg = "Modulo 11";
        isValid = validateBlock(b1, modulo11Arrecadacao) && validateBlock(b2, modulo11Arrecadacao) && validateBlock(b3, modulo11Arrecadacao) && validateBlock(b4, modulo11Arrecadacao);
    } else {
        return { status: 'invalid', error: 'Identificador de referência inválido (3º dígito).' };
    }

    if (!isValid) return { status: 'invalid', error: `Erro nos dígitos verificadores (${modAlg}).` };

    const barCode = b1.substring(0, 11) + b2.substring(0, 11) + b3.substring(0, 11) + b4.substring(0, 11);
    
    const segmentoId = barCode[1];
    const valorId = barCode[3];
    let valor = 0;
    let valorStr = "Referência (Sem Valor)";
    
    if (valorId === '6' || valorId === '8') {
         valor = parseFloat(barCode.substring(4, 15)) / 100;
         valorStr = valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    }
    
    const empresaId = barCode.substring(15, 19);
    const livre = barCode.substring(19);

    return {
        status: 'valid',
        banco: 'Arrecadação / Convênio',
        segmento: `${segmentoId} - ${ARRECADACAO_SEGMENTS[segmentoId] || 'Outros'}`,
        valor: valorStr,
        vencimento: 'Consulte o documento', 
        barCode: barCode,
        details: {
            empresaOrgao: empresaId,
            campoLivre: livre
        }
    };
}

export function processRawBarcode(barCode) {
    if (barCode[0] === '8') {
         const segmentoId = barCode[1];
         const valorId = barCode[2]; 
         
         let valor = 0;
         let valorStr = "Referência (Sem Valor)";
         
         if (valorId === '6' || valorId === '8') {
             valor = parseFloat(barCode.substring(4, 15)) / 100;
             valorStr = valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
         }
         
         return {
            status: 'valid',
            banco: 'Arrecadação (Via Código de Barras)',
            segmento: `${segmentoId} - ${ARRECADACAO_SEGMENTS[segmentoId] || 'Outros'}`,
            valor: valorStr,
            vencimento: 'Consulte o documento',
            barCode: barCode,
            details: {
                empresaOrgao: barCode.substring(15, 19),
                campoLivre: barCode.substring(19)
            },
            originalLinha: "Lido via Scanner (44 dígitos)" 
         };

    } else {
        const bancoCode = barCode.substring(0, 3);
        const fator = barCode.substring(5, 9);
        const valorStr = barCode.substring(9, 19);
        const campoLivre = barCode.substring(19);
        
        const valor = parseFloat(valorStr) / 100;
        const dataVencimento = calculateDate(fator);
        
        const details = parseCampoLivre(bancoCode, campoLivre);
        
        return {
            status: 'valid',
            banco: `${bancoCode} - ${BANKS[bancoCode] || 'Desconhecido'}`,
            valor: valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }),
            vencimento: dataVencimento ? dataVencimento.toLocaleDateString('pt-BR') : 'Contra Apresentação',
            barCode: barCode,
            details: details,
            originalLinha: "Lido via Scanner (44 dígitos)"
        };
    }
}

export function verificarReversibilidade(barCode, linhaOriginal) {
    if (barCode.length !== 44) return false;

    const banco = barCode.substring(0, 3);
    const moeda = barCode.substring(3, 4);
    const dvGeral = barCode.substring(4, 5);
    const fator = barCode.substring(5, 9);
    const valor = barCode.substring(9, 19);
    const campoLivre = barCode.substring(19);

    const cl1 = campoLivre.substring(0, 5);
    const f1Body = banco + moeda + cl1;
    const f1Dv = modulo10(f1Body);
    const f1 = f1Body + f1Dv;

    const cl2 = campoLivre.substring(5, 15);
    const f2Body = cl2;
    const f2Dv = modulo10(f2Body);
    const f2 = f2Body + f2Dv;

    const cl3 = campoLivre.substring(15, 25);
    const f3Body = cl3;
    const f3Dv = modulo10(f3Body);
    const f3 = f3Body + f3Dv;

    const f4 = dvGeral;
    const f5 = fator + valor;

    const linhaGerada = f1 + f2 + f3 + f4 + f5;
    
    return linhaGerada === linhaOriginal;
}

export function validateBlock(block, algoFunc) {
    const data = block.substring(0, 11);
    const dv = block.substring(11, 12);
    return algoFunc(data) == dv;
}

export function calculateDate(fator) {
    const f = parseInt(fator);
    if (f === 0) return null;
    const base = new Date(1997, 9, 7); 
    const date = new Date(base.getTime() + (f * 86400000));
    date.setMinutes(date.getMinutes() + date.getTimezoneOffset());
    if (date.getFullYear() < 2024) {
         const baseNew = new Date(2025, 1, 22); 
         return new Date(baseNew.getTime() + ((f - 1000) * 86400000));
    }
    return date;
}

export function modulo10(bloco) {
    let soma = 0;
    let multiplicador = 2;
    for (let i = bloco.length - 1; i >= 0; i--) {
        let resultado = parseInt(bloco[i]) * multiplicador;
        if (resultado > 9) resultado = Math.floor(resultado / 10) + (resultado % 10);
        soma += resultado;
        multiplicador = multiplicador === 2 ? 1 : 2;
    }
    let resto = soma % 10;
    return (10 - resto) % 10;
}

export function modulo11(bloco) {
    let soma = 0;
    let mult = 2;
    for (let i = bloco.length - 1; i >= 0; i--) {
        soma += parseInt(bloco[i]) * mult;
        mult++;
        if (mult > 9) mult = 2;
    }
    let resto = soma % 11;
    let dv = 11 - resto;
    if (dv === 10 || dv === 11) return 1;
    if (dv > 9) return 1;
    return dv;
}

export function modulo11Arrecadacao(bloco) {
    let soma = 0;
    let mult = 2;
    for (let i = bloco.length - 1; i >= 0; i--) {
        soma += parseInt(bloco[i]) * mult;
        mult++;
        if (mult > 9) mult = 2;
    }
    let resto = soma % 11;
    if (resto === 0 || resto === 1) return 0;
    if (resto === 10) return 1;
    return 11 - resto;
}
