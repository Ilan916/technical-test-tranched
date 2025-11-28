<script lang="ts">
	import '../app.css';
	import { onMount } from 'svelte';
	import {
		inactiveLoans,
		activeLoans,
		inactiveLoanCount,
		activeLoanCount,
		selectedInactiveIds,
		isMoving,
		allInactiveSelected,
		loadData,
		toggleLoanSelection,
		toggleAllLoansSelection,
		moveSelectedLoans,
		clearErrors,
		calculateCurrentBalance
	} from '$lib/stores/loans';

	onMount(async () => {
		await loadData();
	});
</script>

<div class="container">
	<h1>Loan Management</h1>

	<div class="tables-wrapper">
		<section class="inactive-section">
		<h2>Inactive Loans ({$inactiveLoanCount})</h2>
		{#if $inactiveLoans.length === 0}
			<p>No inactive loans</p>
		{:else}
			<table>
				<thead>
					<tr>
						<th>
							<input
								type="checkbox"
								checked={$allInactiveSelected}
								on:change={toggleAllLoansSelection}
								disabled={$isMoving}
							/>
						</th>
						<th>ID</th>
						<th>Initial Debt</th>
						<th>Paid</th>
						<th>Current Balance</th>
						<th>Status</th>
					</tr>
				</thead>
				<tbody>
					{#each $inactiveLoans as loan (loan.id)}
						<tr class:error={!!loan.error} class:loading={loan.isLoading}>
							<td>
								<input
									type="checkbox"
									checked={$selectedInactiveIds.has(loan.id)}
									on:change={() => toggleLoanSelection(loan.id)}
									disabled={$isMoving || loan.isLoading}
								/>
							</td>
							<td>{loan.id}</td>
							<td>${loan.initialDebt.toFixed(2)}</td>
							<td>${loan.paid.toFixed(2)}</td>
							<td>${calculateCurrentBalance(loan).toFixed(2)}</td>
							<td>
								{#if loan.isLoading}
									<span class="status-loading">Moving...</span>
								{:else if loan.error}
									<div class="status-error">
										<span>{loan.error}</span>
										<button on:click={() => clearErrors(loan.id)} class="retry-btn">Clear</button>
									</div>
								{:else}
									<span class="status-idle">Idle</span>
								{/if}
							</td>
						</tr>
					{/each}
				</tbody>
			</table>

			<button
				on:click={moveSelectedLoans}
				disabled={$selectedInactiveIds.size === 0 || $isMoving}
				class="move-btn"
			>
				{$isMoving ? 'Moving...' : 'Move to Active'}
			</button>
		{/if}
	</section>

	<section class="active-section">
		<h2>Active Loans ({$activeLoanCount})</h2>
		{#if $activeLoans.length === 0}
			<p>No active loans</p>
		{:else}
			<table>
				<thead>
					<tr>
						<th>ID</th>
						<th>Initial Debt</th>
						<th>Paid</th>
						<th>Current Balance</th>
					</tr>
				</thead>
				<tbody>
					{#each $activeLoans as loan (loan.id)}
						<tr>
							<td>{loan.id}</td>
							<td>${loan.initialDebt.toFixed(2)}</td>
							<td>${loan.paid.toFixed(2)}</td>
							<td>${calculateCurrentBalance(loan).toFixed(2)}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		{/if}
	</section>
</div>
</div>
