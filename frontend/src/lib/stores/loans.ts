import { writable, derived } from 'svelte/store';
import { client } from '$lib/core/client';
import type { LoanWithState, Loan } from '$lib/types/loan.types';

// principal States
export const inactiveLoans = writable<LoanWithState[]>([]);
export const activeLoans = writable<LoanWithState[]>([]);
export const inactiveLoanCount = writable(0);
export const activeLoanCount = writable(0);
export const selectedInactiveIds = writable<Set<number>>(new Set());
export const isMoving = writable(false);

// Derived store to check if all inactive loans are selected
export const allInactiveSelected = derived(
	[inactiveLoans, selectedInactiveIds],
	([$loans, $selected]) => $selected.size === $loans.length && $loans.length > 0
);

// Load initial data
export async function loadData() {
	try {
		const [inactive, active, inactiveCount, activeCount] = await Promise.all([
			client.getInactiveLoans.query(),
			client.getActiveLoans.query(),
			client.getInactiveLoanCount.query(),
			client.getActiveLoanCount.query()
		]);

		inactiveLoans.set(inactive);
		activeLoans.set(active);
		inactiveLoanCount.set(inactiveCount);
		activeLoanCount.set(activeCount);
	} catch (error) {
		console.error('Error loading data:', error);
	}
}

// toggle inactive loan selection
export function toggleLoanSelection(loanId: number) {
	selectedInactiveIds.update((ids) => {
		const newIds = new Set(ids);
		if (newIds.has(loanId)) {
			newIds.delete(loanId);
		} else {
			newIds.add(loanId);
		}
		return newIds;
	});
}

// toggle all inactive loans selection
export function toggleAllLoansSelection() {
	selectedInactiveIds.update((ids) => {
		let $inactiveLoans: LoanWithState[] = [];
		inactiveLoans.subscribe((loans) => {
			$inactiveLoans = loans;
		})();

		if (ids.size === $inactiveLoans.length && $inactiveLoans.length > 0) {
			return new Set();
		} else {
			return new Set($inactiveLoans.map((l) => l.id));
		}
	});
}

// move selected loans to active loans
export async function moveSelectedLoans() {
	isMoving.set(true);

	let $selectedIds: number[] = [];
	let $inactiveLoans: LoanWithState[] = [];

	selectedInactiveIds.subscribe((ids) => {
		$selectedIds = Array.from(ids);
	})();

	inactiveLoans.subscribe((loans) => {
		$inactiveLoans = loans;
	})();

	// Mark loans as loading
	for (const loanId of $selectedIds) {
		const loanIndex = $inactiveLoans.findIndex((l) => l.id === loanId);
		if (loanIndex !== -1) {
			$inactiveLoans[loanIndex].isLoading = true;
		}
	}
	inactiveLoans.set([...$inactiveLoans]);

	// Move each loan
	for (const loanId of $selectedIds) {
		try {
			const loan = await client.moveLoanToActive.mutate(loanId);

			// Remove from inactive array and add to active array
			inactiveLoans.update((loans) => loans.filter((l) => l.id !== loanId));
			activeLoans.update((loans) => [...loans, loan]);

			// Update counts
			inactiveLoanCount.update((count) => count - 1);
			activeLoanCount.update((count) => count + 1);
		} catch (error: any) {
			const errorMessage = error.message || 'Failed to move loan';
			inactiveLoans.update((loans) => {
				const loanIndex = loans.findIndex((l) => l.id === loanId);
				if (loanIndex !== -1) {
					loans[loanIndex].error = errorMessage;
					loans[loanIndex].isLoading = false;
				}
				return [...loans];
			});
		}
	}

	// Reset
	selectedInactiveIds.set(new Set());
	isMoving.set(false);
}

// Clear errors for a loan
export function clearErrors(loanId: number) {
	inactiveLoans.update((loans) => {
		const loanIndex = loans.findIndex((l) => l.id === loanId);
		if (loanIndex !== -1) {
			loans[loanIndex].error = undefined;
		}
		return [...loans];
	});
}

// Calculate the current balance (initial debt - paid)
export function calculateCurrentBalance(loan: Loan): number {
	return loan.initialDebt - loan.paid;
}
