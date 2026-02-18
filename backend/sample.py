import bcrypt
pw = b"admin"
pw_hash = bcrypt.hashpw(pw, bcrypt.gensalt()).decode('utf-8')
print(pw_hash)  # store this string in DB