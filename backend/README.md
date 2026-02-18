# Auth API (FastAPI)

Quick start

1. Set the database connection string in the environment variable `DB_CONN_STR`.

Examples:

- SQL Server Windows Authentication (your server):

	DRIVER={ODBC Driver 17 for SQL Server};SERVER=Z14-55N\\SQLEXPRESS;DATABASE=FFS_DB;Trusted_Connection=yes;TrustServerCertificate=yes

- SQL Server SQL Authentication (username/password):

	DRIVER={ODBC Driver 17 for SQL Server};SERVER=localhost;DATABASE=FFS_DB;UID=sa;PWD=your_password;TrustServerCertificate=yes

2. Install dependencies:

```bash
pip install -r requirements.txt
```

3. Run the app (development):

```bash
python main.py
# or
uvicorn main:app --reload
```

4. Login request example:

```bash
curl -X POST "http://127.0.0.1:8000/auth/login" -H "Content-Type: application/json" -d '{"username":"alice","password":"secret"}'
```

Notes
- The endpoint expects the `password_hash` column in `dbo.UserDetails` to contain a bcrypt hash (bytes or utf-8 string).
- If your hashes use a different scheme, update the verification logic in `main.py` accordingly.
