import { useState } from 'react';

export const useBalance = (initialAmount = 0) => {
    const [balance, setBalance] = useState(initialAmount);

    const addFunds = (amount) => setBalance(prev => prev + amount);
    const subtractFunds = (amount) => {
        if (balance >= amount) {
            setBalance(prev => prev - amount);
            return true;
        }
        return false;
    };

    return { balance, addFunds, subtractFunds };
};