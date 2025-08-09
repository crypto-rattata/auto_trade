const bot = {
    current_loop: 0,
    current_price: 0,
    total_trades: 0,
    total_wons: 0,
    total_profit: 0,
    initial_balance: 100,
    current_balance: 100,
    finished_balance: 0,
    prices: [],
    positions: [],
    backtest_results: {
        total_trades: 0,
        profitable_trades: 0,
        total_profit: 0
    },

    fetch_candles: async function(symbol = "ETHUSDT", interval = 5, limit = 1) {
        const endpoint = `https://api.bybit.com/v5/market/kline?symbol=${symbol}&interval=${interval}&limit=${limit}`;
        try {
            const res = await fetch(endpoint);
            if (!res || !res.ok) {
                console.error(`Error with API response`);
                return false;
            }
            const data = await res.json();
            if (!data || !data.result) {
                console.error(`Error while reading JSON data.`);
                return false;
            }
            return data.result.list;
        } catch (err) {
            console.error(err);
            return false;
        }
    },

    start: async function(max_loops = 100) {
        while (true) {
            this.current_loop++;
            const candles = await this.fetch_candles();
            if (!candles) {
                console.log("Failed to fetch candles, retrying...");
                continue;
            }

            this.current_price = parseFloat(candles[0][4]);
            this.prices.push(this.current_price);

            if (this.positions.length === 0) {
                console.log(`Opening first position at price: ${this.current_price}`);
                this.positions.push([this.current_price, this.current_balance * 0.10]);
                this.current_balance -= this.current_balance * 0.10;
                this.backtest_results.total_trades += 1;
            } else {
                const last_position = this.positions[this.positions.length - 1];
                const moved_by = (this.current_price - last_position[0]) / last_position[0] * 100;

                if (moved_by >= 1 || moved_by <= -1) {
                    if (moved_by <= -1) {
                        console.log(`Price dropped by ${moved_by.toFixed(2)}%, opening new position at price: ${this.current_price}`);
                        this.positions.push([this.current_price, this.current_balance * 0.10]);
                        this.current_balance -= this.current_balance * 0.10;
                        this.backtest_results.total_trades += 1;
                    } else if (moved_by >= 1) {
                        const oldest_position = this.positions[0];
                        const profit = (this.current_price - oldest_position[0]) / oldest_position[0] * 100;

                        if (profit >= 1.1) {
                            console.log(`Closing oldest position with profit. Entry: ${oldest_position[0]}, Exit: ${this.current_price}`);
                            const position_profit = oldest_position[1] * (profit / 100);
                            this.current_balance += oldest_position[1] * (1 + profit / 100);
                            this.backtest_results.total_trades += 1;
                            this.backtest_results.profitable_trades += 1;
                            this.backtest_results.total_profit += position_profit;
                            this.positions.shift();
                        }
                    }
                }

                if (this.current_loop % 10 === 0) {
                    this.print_stats();
                }

                console.log({
                    Current_Price: this.current_price,
                    Balance: this.current_balance.toFixed(2),
                    Positions_Length: this.positions.length,
                    Last_Position_Entry: this.positions.length > 0 ? this.positions[this.positions.length - 1][0] : 0,
                    Profit_From_Oldest: this.positions.length > 0 ? ((this.current_price - this.positions[0][0]) / this.positions[0][0] * 100).toFixed(2) : 0
                });
            }

            console.log(`Loop ${this.current_loop}/${max_loops}: Nothing to do at this moment.`);
            await new Promise(resolve => setTimeout(resolve, 10000)); // odpala sie co 10s
        }

        this.finished_balance = this.current_balance;
        this.print_final_stats();
    },

    print_stats: function() {
        console.log(`
        === Trading Stats ===
        Current Loop: ${this.current_loop}
        Current Balance: ${this.current_balance.toFixed(2)}
        Total Trades: ${this.backtest_results.total_trades}
        Profitable Trades: ${this.backtest_results.profitable_trades}
        Win Rate: ${this.backtest_results.total_trades > 0 ? ((this.backtest_results.profitable_trades / this.backtest_results.total_trades) * 100).toFixed(2) : 0}%
        Total Profit: ${this.backtest_results.total_profit.toFixed(2)}
        Open Positions: ${this.positions.length}
        ===================
        `);
    },

    print_final_stats: function() {
        console.log(`
        === Final Trading Report ===
        Initial Balance: ${this.initial_balance.toFixed(2)}
        Final Balance: ${this.finished_balance.toFixed(2)}
        Total Trades: ${this.backtest_results.total_trades}
        Profitable Trades: ${this.backtest_results.profitable_trades}
        Win Rate: ${this.backtest_results.total_trades > 0 ? ((this.backtest_results.profitable_trades / this.backtest_results.total_trades) * 100).toFixed(2) : 0}%
        Total Profit: ${this.backtest_results.total_profit.toFixed(2)}
        Return on Investment: ${((this.finished_balance - this.initial_balance) / this.initial_balance * 100).toFixed(2)}%
        ===========================
        `);
    }
};

// Start the bot simulation
bot.start();
