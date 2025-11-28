	export interface Loan {
		id: number;
		initialDebt: number;
		paid: number;
	}

	export interface LoanWithState extends Loan {
		isLoading?: boolean;
		error?: string;
	}