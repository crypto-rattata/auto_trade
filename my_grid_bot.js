const gridBot = {
    prices: [], // Tablica przechowujaca ceny
    positions: [], // Tablica otwartych pozycji [cena_wejscia, wartosc_pozycji]
    available_balance: 100, // Dostepne saldo w USDT
    round: 0, // Licznik petli
    backtest_results: { // Wyniki backtestu
        initial_balance: 100,
        final_balance: 0,
        total_trades: 0,
        profitable_trades: 0,
        total_profit: 0
    },

    // Pobieram swiece z Bybit API
    get_candle: async function(){
        // 1. Tworze endpoint do API z limitem 1000 swiec, interwal 1 minuta
        const endpoint = `https://api.bybit.com/v5/market/kline?symbol=ETHUSDT&interval=1&limit=1000`;
        try{
            // 2. Wykonuje zapytanie do API
            const res = await fetch(endpoint);
            // 3. Sprawdzam, czy odpowiedz jest poprawna
            if(!res || !res.ok){
                console.log(`error with api respond`);
                return false; 
            }
            // 4. Parsuje odpowiedz na JSON
            const data = await res.json();
            // 5. Sprawdzam, czy dane istnieja i sa poprawne
            if(!data || !data.result){
                console.log(`error while reading data from api response.`);
                return false;
            }
            // 6. Zwracam liste swiec
            return data.result.list; 
        }
        catch(err){
            console.log(`error: ${err}`);
            return false;
        }
    },

    backtest: async function(){
        // 7. Pobieram 1000 swiec do backtestu
        const candles = await this.get_candle();
        if(!candles) return false;

        // 8. Zaczynam backtest od najstarszej swiecy
        console.log(`Starting backtest with ${candles.length} candles`);
        for (let i = candles.length - 1; i >= 0; i--) {
            // 9. Czytam i zapisuje aktualna cene zamkniecia
            const current_price = parseFloat(candles[i][4]);
            this.prices.push(current_price);

            // 10. Jesli nie ma otwartych pozycji, otwieram pierwsza
            if(this.positions.length === 0){
                console.log(`Backtest - Opening first position at price: ${current_price}`);
                this.positions.push([current_price, this.available_balance * 0.10]);
                this.available_balance -= this.available_balance * 0.10;
                this.backtest_results.total_trades += 1;
            }
            // 11. Sprawdzam ostatnia otwarta pozycje
            else {
                const last_position = this.positions[this.positions.length - 1];
                // 12. Obliczam procentowy ruch ceny od ceny wejscia ostatniej pozycji
                const moved_by = (current_price - last_position[0]) / last_position[0] * 100;

                // 13. Sprawdzam, czy cena poruszyla sie o 1% w gore lub w dol
                if(moved_by <= -1){
                    // 14. Cena spadla o 1% lub wiecej, dokupuje nowa pozycje
                    console.log(`Backtest - Price dropped by ${moved_by}%, opening new position at price: ${current_price}`);
                    this.positions.push([current_price, this.available_balance * 0.10]);
                    this.available_balance -= this.available_balance * 0.10;
                    this.backtest_results.total_trades += 1;
                }
                else if(moved_by >= 1){
                    // 15. Cena wzrosla o 1% lub wiecej, sprawdzam najstarsza pozycje
                    const oldest_position = this.positions[0];
                    const profit = (current_price - oldest_position[0]) / oldest_position[0] * 100;
                    // 16. Jesli najstarsza pozycja ma zysk >= 5%, zamykam ja
                    if(profit >= 5){
                        console.log(`Backtest - Oldest position closed with profit. Entry: ${oldest_position[0]}, Exit: ${current_price}`);
                        const position_profit = oldest_position[1] * (profit / 100);
                        this.available_balance += oldest_position[1] * (1 + profit / 100);
                        this.backtest_results.total_trades += 1;
                        this.backtest_results.profitable_trades += 1;
                        this.backtest_results.total_profit += position_profit;
                        this.positions.shift();
                    }
                }
            }

            // 17. Wyświetlam aktualny stan
            console.log({
                Current_Price: current_price,
                Balance: this.available_balance,
                Positions_Length: this.positions.length,
                Last_Position_Entry: this.positions.length > 0 ? this.positions[this.positions.length - 1][0] : 0,
                Profit_From_Oldest: this.positions.length > 0 ? ((current_price - this.positions[0][0]) / this.positions[0][0] * 100) : 0
            });
        }

        // 18. Zapisuje wyniki backtestu
        this.backtest_results.final_balance = this.available_balance;
    },

    start: async function(){
        // 19. Zwiekszam licznik petli
        this.round += 1;

        // 20. Wykonuje backtest tylko w pierwszej petli
        if (this.round === 1) {
            await this.backtest();
            // 21. Resetuje stan po backteście
            this.available_balance = 100;
            this.positions = [];
            this.prices = [];
        }

        // 22. Pobieram aktualna swiece
        const current_candle = await this.get_candle();
        if(!current_candle) return false;

        // 23. Czytam i zapisuje aktualna cene zamkniecia
        const current_price = parseFloat(current_candle[0][4]);
        this.prices.push(current_price);

        // 24. Jesli nie ma otwartych pozycji, otwieram pierwsza
        if(this.positions.length === 0){
            console.log(`Opening first position at price: ${current_price}`);
            this.positions.push([current_price, this.available_balance * 0.10]);
            this.available_balance -= this.available_balance * 0.10;
        }
        // 25. Sprawdzam ostatnia otwarta pozycje
        else {
            const last_position = this.positions[this.positions.length - 1];
            // 26. Obliczam procentowy ruch ceny od ceny wejscia ostatniej pozycji
            const moved_by = (current_price - last_position[0]) / last_position[0] * 100;

            // 27. Sprawdzam, czy cena poruszyla sie o 1% w gore lub w dol
            if(moved_by <= -1){
                // 28. Cena spadla o 1% lub wiecej, dokupuje nowa pozycje
                console.log(`Price dropped by ${moved_by}%, opening new position at price: ${current_price}`);
                this.positions.push([current_price, this.available_balance * 0.10]);
                this.available_balance -= this.available_balance * 0.10;
            }
            else if(moved_by >= 1){
                // 29. Cena wzrosla o 1% lub wiecej, sprawdzam najstarsza pozycje
                const oldest_position = this.positions[0];
                const profit = (current_price - oldest_position[0]) / oldest_position[0] * 100;
                // 30. Jesli najstarsza pozycja ma zysk >= 5%, zamykam ja
                if(profit >= 1.1){
                    console.log(`Oldest position closed with profit. Entry: ${oldest_position[0]}, Exit: ${current_price}`);
                    this.available_balance += oldest_position[1] * (1 + profit / 100);
                    this.positions.shift();
                }
            }
        }

        // 32. Zwracam true, aby kontynuowac petle
        return true;
    },
};

// 33. Uruchamiam bota asynchronicznie co 1 minute
(async () => {
    await gridBot.start();
    console.log(`Backtest finished. Results:`);
    console.log({
        Initial_Balance: gridBot.backtest_results.initial_balance,
        Final_Balance: gridBot.backtest_results.final_balance,
        Total_Trades: gridBot.backtest_results.total_trades,
        Profitable_Trades: gridBot.backtest_results.profitable_trades,
        Total_Profit: gridBot.backtest_results.total_profit,
        Profit_Percentage: ((gridBot.backtest_results.final_balance - gridBot.backtest_results.initial_balance) / gridBot.backtest_results.initial_balance * 100)
    });
    while (true) {
        await gridBot.start();
        await new Promise(resolve => setTimeout(resolve, 1 * 60 * 1000)); // Czekam 1 minute
    }
})();
