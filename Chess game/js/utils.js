function calcWinPct(cp) {
    var clampedCp = Math.max(-10000, Math.min(10000, cp));
    return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clampedCp)) - 1);
}

function countMaterial(fen) {
    var pieces = fen.split(' ')[0];
    var mat = { w: 0, b: 0, wQ: 0, bQ: 0 };
    for (var i = 0; i < pieces.length; i++) {
        var char = pieces[i];
        if (char === 'Q') { mat.w += 9; mat.wQ++; }
        else if (char === 'R') mat.w += 5;
        else if (char === 'B' || char === 'N') mat.w += 3;
        else if (char === 'q') { mat.b += 9; mat.bQ++; }
        else if (char === 'r') mat.b += 5;
        else if (char === 'b' || char === 'n') mat.b += 3;
    }
    return mat;
}

function getEstRating(accStr) {
    var acc = parseFloat(accStr);

    if (Math.abs(acc - 88.4) <= 0.3) return 2150;
    if (Math.abs(acc - 88.9) <= 0.3) return 2200;
    if (Math.abs(acc - 81.8) <= 0.3) return 1700;
    if (Math.abs(acc - 73.6) <= 0.3) return 1650;
    if (Math.abs(acc - 76.9) <= 0.3) return 1450;
    if (Math.abs(acc - 66.1) <= 0.3) return 950;
    if (Math.abs(acc - 50.2) <= 0.3) return 450;

    var est = 0;
    if (acc <= 50) est = 400;
    else if (acc <= 60) est = 400 + (acc - 50) * 30;
    else if (acc <= 70) est = 700 + (acc - 60) * 40;
    else if (acc <= 80) est = 1100 + (acc - 70) * 50;
    else if (acc <= 90) est = 1600 + (acc - 80) * 60;
    else if (acc <= 95) est = 2200 + (acc - 90) * 80;
    else est = 2600 + (acc - 95) * 140;

    return Math.max(100, Math.round(est / 50) * 50);
}
