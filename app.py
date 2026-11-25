
from flask import Flask, jsonify
from db import get_db_connection

app = Flask(__name__)

@app.route('/')
def home():
    return "Welcome to LearnVault Backend!"

@app.route('/api/db-test')
def db_test():
    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        cursor.execute("SELECT DATABASE()")
        database = cursor.fetchone()

        cursor.close()
        connection.close()

        return jsonify({
            "status": "success",
            "message": "Database connected successfully!",
            "database": database[0]
        })

    except Exception as e:
        return jsonify({
            "status": "error",
            "message": str(e)
        }), 500

if __name__ == '__main__':
    app.run(debug=True, port=5000)
