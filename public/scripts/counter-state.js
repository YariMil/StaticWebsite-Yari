// Shared by the counter and leaderboard so a score always earns the same color.
window.ClickCounterState = (() => {
    const storageKey = 'clickCount';
    const clicksPerNoticeableColorChange = 30;
    const colorMutedness = 0.64;

    function readScore() {
        try {
            const score = Number(localStorage.getItem(storageKey));
            return Number.isSafeInteger(score) && score >= 0 ? score : 0;
        } catch (error) {
            console.warn('Saved clicks could not be loaded.', error);
            return 0;
        }
    }

    function colorForScore(score) {
        const progress = score / clicksPerNoticeableColorChange;
        const amplitude = 125 * (1 - Math.max(0, Math.min(1, colorMutedness)));
        return [
            Math.round(130 + amplitude * Math.sin(progress * 0.74 - Math.PI / 2)),
            Math.round(130 + amplitude * Math.sin(progress * 1.06 - Math.PI / 2)),
            Math.round(130 + amplitude * Math.sin(progress * 1.42 + Math.PI / 2))
        ];
    }

    return { storageKey, clicksPerNoticeableColorChange, readScore, colorForScore };
})();
