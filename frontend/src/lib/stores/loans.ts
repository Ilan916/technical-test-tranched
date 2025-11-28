import { writable, derived } from 'svelte/store';
import { client } from '$lib/core/client';
import type { LoanWithState, Loan } from '$lib/types/loan.types';

// État principal
export const inactiveLoans = writable<LoanWithState[]>([]);
export const activeLoans = writable<LoanWithState[]>([]);
export const inactiveLoanCount = writable(0);
export const activeLoanCount = writable(0);
export const selectedInactiveIds = writable<Set<number>>(new Set());
export const isMoving = writable(false);

// Store dérivé pour vérifier si tous les prêts sont sélectionnés
export const allInactiveSelected = derived(
	[inactiveLoans, selectedInactiveIds],
	([$loans, $selected]) => $selected.size === $loans.length && $loans.length > 0
);

/**
 * Charge les données depuis l'API
 */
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

/**
 * Bascule la sélection d'un prêt
 */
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

/**
 * Sélectionne/désélectionne tous les prêts inactifs
 */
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

/**
 * Déplace les prêts sélectionnés vers les prêts actifs
 */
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

	// Marquer les prêts comme en cours de chargement
	for (const loanId of $selectedIds) {
		const loanIndex = $inactiveLoans.findIndex((l) => l.id === loanId);
		if (loanIndex !== -1) {
			$inactiveLoans[loanIndex].isLoading = true;
		}
	}
	inactiveLoans.set([...$inactiveLoans]);

	// Déplacer chaque prêt
	for (const loanId of $selectedIds) {
		try {
			const loan = await client.moveLoanToActive.mutate(loanId);

			// Retirer du tableau inactif et ajouter à actif
			inactiveLoans.update((loans) => loans.filter((l) => l.id !== loanId));
			activeLoans.update((loans) => [...loans, loan]);

			// Mettre à jour les comptages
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

	// Réinitialiser
	selectedInactiveIds.set(new Set());
	isMoving.set(false);
}

//Efface les erreurs d'un prêt
export function clearErrors(loanId: number) {
	inactiveLoans.update((loans) => {
		const loanIndex = loans.findIndex((l) => l.id === loanId);
		if (loanIndex !== -1) {
			loans[loanIndex].error = undefined;
		}
		return [...loans];
	});
}

//Calcule le solde courant (dette initiale - payé)
export function calculateCurrentBalance(loan: Loan): number {
	return loan.initialDebt - loan.paid;
}
