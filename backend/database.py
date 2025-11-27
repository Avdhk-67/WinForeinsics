import sqlite3
import hashlib
from pathlib import Path
from datetime import datetime

class UserDatabase:
    def __init__(self, db_path='../users.db'):
        self.db_path = db_path
        self.init_database()
    
    def init_database(self):
        """Initialize the user database"""
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        
        # Create users table
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                full_name TEXT,
                email TEXT,
                organization TEXT,
                role TEXT DEFAULT 'analyst',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                last_login TIMESTAMP
            )
        ''')
        
        conn.commit()
        conn.close()
        print("Database initialized successfully")
    
    def register_user(self, username, password, full_name='', email='', organization=''):
        """Register a new user"""
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        
        # Hash the password
        password_hash = hashlib.sha256(password.encode()).hexdigest()
        
        try:
            cursor.execute('''
                INSERT INTO users (username, password_hash, full_name, email, organization, role)
                VALUES (?, ?, ?, ?, ?, ?)
            ''', (username, password_hash, full_name, email, organization, 'analyst'))
            conn.commit()
            conn.close()
            return True, "Registration successful"
        except sqlite3.IntegrityError:
            conn.close()
            return False, "Username already exists"
        except Exception as e:
            conn.close()
            return False, str(e)
    
    def authenticate(self, username, password):
        """Authenticate a user"""
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        
        password_hash = hashlib.sha256(password.encode()).hexdigest()
        
        cursor.execute('''
            SELECT username, role, email, full_name, organization FROM users
            WHERE username = ? AND password_hash = ?
        ''', (username, password_hash))
        
        user = cursor.fetchone()
        
        if user:
            # Update last login
            cursor.execute('''
                UPDATE users SET last_login = CURRENT_TIMESTAMP
                WHERE username = ?
            ''', (username,))
            conn.commit()
            
            result = {
                'username': user[0],
                'role': user[1],
                'email': user[2],
                'full_name': user[3],
                'organization': user[4]
            }
        else:
            result = None
        
        conn.close()
        return result
    
    def user_exists(self, username):
        """Check if username exists"""
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        
        cursor.execute('SELECT username FROM users WHERE username = ?', (username,))
        user = cursor.fetchone()
        
        conn.close()
        return user is not None
