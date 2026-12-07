/**
 * Computes the default name for a newly created board based on the user's
 * existing boards:
 * - First board (0 existing) -> "My First Board"
 * - Subsequent boards        -> "My Board #N" (starting at count + 1, skipping
 *                               any number already in use case-insensitively)
 */
export function getDefaultBoardName(existingBoardNames: string[]): string {
    if (existingBoardNames.length === 0) {
        return 'My First Board';
    }

    const used = new Set(existingBoardNames.map((name) => name.trim().toLowerCase()));
    let num = existingBoardNames.length + 1;
    while (used.has(`my board #${num}`)) {
        num += 1;
    }

    return `My Board #${num}`;
}
