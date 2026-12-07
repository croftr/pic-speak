import { test, expect } from '@playwright/test';
import { getDefaultBoardName } from './board-naming';

test.describe('getDefaultBoardName', () => {
    test('returns "My First Board" when the user has no boards', () => {
        expect(getDefaultBoardName([])).toBe('My First Board');
    });

    test('returns "My Board #2" when the user has 1 board', () => {
        expect(getDefaultBoardName(['My First Board'])).toBe('My Board #2');
        expect(getDefaultBoardName(['Morning Routine'])).toBe('My Board #2');
    });

    test('increments based on board count', () => {
        expect(getDefaultBoardName(['My First Board', 'My Board #2'])).toBe('My Board #3');
        expect(getDefaultBoardName(['A', 'B', 'C'])).toBe('My Board #4');
    });

    test('skips numbers already taken after earlier boards are deleted', () => {
        expect(getDefaultBoardName(['My Board #2'])).toBe('My Board #3');
        expect(getDefaultBoardName(['My Board #2', 'My Board #3'])).toBe('My Board #4');
    });

    test('matches existing names case-insensitively and ignores outer whitespace', () => {
        expect(getDefaultBoardName(['  my board #2  '])).toBe('My Board #3');
        expect(getDefaultBoardName(['MY BOARD #2', 'my board #3'])).toBe('My Board #4');
    });
});
