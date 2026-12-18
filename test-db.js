const pool = require("./db");

async function testConnection() {
    try {
        const result = await pool.query(
            "SELECT * FROM tasks"
        );

        console.log(result.rows);
    } catch (error) {
        console.error(error.message);
    } finally {
        await pool.end();
    }
}

testConnection();
