function EvalBar({ evaluation, isWhiteBottom = true }) {
    const winPct = calcWinPct(evaluation || 0);
    const whiteHeight = isWhiteBottom ? winPct : (100 - winPct);

    let valDisplay = '0.0';
    if (evaluation > 9000) valDisplay = '+M';
    else if (evaluation < -9000) valDisplay = '-M';
    else if (evaluation) valDisplay = (evaluation > 0 ? '+' : '') + (evaluation / 100).toFixed(1);

    return (
        <div className="w-6 md:w-8 h-full bg-[#3c3937] rounded-sm overflow-hidden flex flex-col justify-end border-2 border-[#4b4847] mr-2 md:mr-4 relative">
            <div
                className="w-full bg-[#e5e5e5] transition-all duration-300 ease-in-out flex flex-col justify-start items-center overflow-hidden"
                style={{ height: `${whiteHeight}%` }}
            >
            </div>
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <span className={`text-[10px] md:text-xs font-bold px-1 rounded-sm bg-opacity-50 ${evaluation >= 0 ? 'text-black bg-white/50' : 'text-white bg-black/50'}`}>
                    {valDisplay}
                </span>
            </div>
        </div>
    );
}

function EvalGraph({ evals, currentPly, onSelectPly }) {
    if (!evals || evals.length === 0) return null;

    const getPts = () => {
        const pts = evals.map((val, i) => {
            const winPct = calcWinPct(val || 0);
            const y = 100 - winPct;
            const x = evals.length > 1 ? (i / (evals.length - 1)) * 100 : 0;
            return `${x},${y}`;
        });
        return `0,100 ${pts.join(' ')} 100,100`;
    };

    return (
        <div className="w-full h-16 md:h-20 bg-[#ffffff] rounded overflow-hidden relative cursor-pointer border-2 border-[#4b4847]"
             onClick={(e) => {
                 const rect = e.currentTarget.getBoundingClientRect();
                 const pct = (e.clientX - rect.left) / rect.width;
                 const ply = Math.round(pct * (evals.length - 1));
                 onSelectPly(Math.max(0, Math.min(evals.length - 1, ply)));
             }}>
             <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full">
                 <polygon points={getPts()} fill="#4b4847" />
                 <line x1="0" y1="50" x2="100" y2="50" stroke="#81b64c" strokeWidth="1" strokeOpacity="0.8" />
             </svg>
             {evals.length > 1 && (
                 <div
                    className="absolute top-0 bottom-0 w-[2px] bg-[#ca3431] z-10 shadow-[0_0_5px_rgba(0,0,0,0.8)] transition-all duration-200"
                    style={{ left: `${(currentPly / (evals.length - 1)) * 100}%` }}
                 ></div>
             )}
        </div>
    );
}
