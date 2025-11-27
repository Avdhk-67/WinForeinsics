"""
WinForensics Flask API
REST API for disk image forensics processing
"""

from flask import Flask, request, jsonify, send_file
from flask_cors import CORS
from werkzeug.utils import secure_filename
import os
import json
from datetime import datetime
import hashlib
from pathlib import Path
import logging
from database import UserDatabase

# Initialize database
db = UserDatabase()

# Import the forensics core (assuming it's in the same directory)
# from winforensics_core import WinForensics

app = Flask(__name__)
CORS(app)

# Configuration
UPLOAD_FOLDER = '../uploads'
OUTPUT_FOLDER = '../outputs'
ALLOWED_EXTENSIONS = {'raw'}
MAX_FILE_SIZE = 10 * 1024 * 1024 * 1024  # 10GB

app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
app.config['OUTPUT_FOLDER'] = OUTPUT_FOLDER
app.config['MAX_CONTENT_LENGTH'] = MAX_FILE_SIZE

# Create necessary directories
Path('../uploads').mkdir(exist_ok=True)
Path('../outputs').mkdir(exist_ok=True)
Path('../logs').mkdir(exist_ok=True)

# Setup logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
    handlers=[
        logging.FileHandler('../logs/api.log'),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger(__name__)


# Audit log
def log_activity(username: str, action: str, details: dict):
    """Log user activity for audit purposes"""
    log_entry = {
        'timestamp': datetime.now().isoformat(),
        'username': username,
        'action': action,
        'details': details
    }
    
    log_file = Path('../logs/audit.json')
    
    # Read existing logs
    logs = []
    if log_file.exists():
        with open(log_file, 'r') as f:
            try:
                logs = json.load(f)
            except:
                logs = []
    
    # Append new log
    logs.append(log_entry)
    
    # Write back
    with open(log_file, 'w') as f:
        json.dump(logs, f, indent=2)
    
    logger.info(f"Activity logged: {username} - {action}")


def allowed_file(filename):
    """Check if file extension is allowed"""
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS


@app.route('/api/register', methods=['POST'])
def register():
    """Register a new user"""
    data = request.get_json()
    username = data.get('username', '').strip()
    password = data.get('password', '').strip()
    full_name = data.get('full_name', '').strip()
    email = data.get('email', '').strip()
    organization = data.get('organization', '').strip()
    
    # Validation
    if not username or not password:
        return jsonify({'error': 'Username and password are required'}), 400
    
    if len(username) < 3:
        return jsonify({'error': 'Username must be at least 3 characters'}), 400
    
    if len(password) < 6:
        return jsonify({'error': 'Password must be at least 6 characters'}), 400
    
    # Register the user
    success, message = db.register_user(username, password, full_name, email, organization)
    
    if success:
        log_activity(username, 'registration', {
            'status': 'success',
            'email': email,
            'organization': organization
        })
        return jsonify({
            'success': True,
            'message': 'Registration successful! Please login.'
        })
    else:
        return jsonify({'error': message}), 400


@app.route('/api/login', methods=['POST'])
def login():
    """Authenticate user"""
    data = request.get_json()
    username = data.get('username', '').strip()
    password = data.get('password', '').strip()
    
    if not username or not password:
        return jsonify({'error': 'Username and password required'}), 400
    
    # Authenticate with database
    user = db.authenticate(username, password)
    
    if user:
        log_activity(username, 'login', {'status': 'success'})
        return jsonify({
            'success': True,
            'username': user['username'],
            'role': user['role'],
            'full_name': user.get('full_name', ''),
            'email': user.get('email', ''),
            'organization': user.get('organization', ''),
            'token': hashlib.sha256(f"{username}{datetime.now()}".encode()).hexdigest()[:32]
        })
    
    log_activity(username, 'login', {'status': 'failed'})
    return jsonify({'error': 'Invalid username or password'}), 401

@app.route('/api/upload', methods=['POST'])
def upload_file():
    """Upload disk image for processing"""
    if 'file' not in request.files:
        return jsonify({'error': 'No file provided'}), 400
    
    file = request.files['file']
    username = request.form.get('username', 'unknown')
    
    if file.filename == '':
        return jsonify({'error': 'No file selected'}), 400
    
    if not allowed_file(file.filename):
        return jsonify({'error': 'Only .raw files are allowed'}), 400
    
    try:
        # Secure filename and save
        filename = secure_filename(file.filename)
        timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
        unique_filename = f"{timestamp}_{filename}"
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], unique_filename)
        
        file.save(filepath)
        
        # Calculate file hash
        file_hash = hashlib.md5()
        with open(filepath, 'rb') as f:
            for chunk in iter(lambda: f.read(4096), b''):
                file_hash.update(chunk)
        
        file_info = {
            'filename': unique_filename,
            'original_name': file.filename,
            'size': os.path.getsize(filepath),
            'md5': file_hash.hexdigest(),
            'upload_time': datetime.now().isoformat()
        }
        
        log_activity(username, 'file_upload', file_info)
        
        return jsonify({
            'success': True,
            'file_id': unique_filename,
            'file_info': file_info
        })
        
    except Exception as e:
        logger.error(f"Upload error: {e}")
        return jsonify({'error': str(e)}), 500


@app.route('/api/process', methods=['POST'])
def process_image():
    """Process disk image and extract artifacts"""
    data = request.get_json()
    file_id = data.get('file_id')
    artifacts = data.get('artifacts', [])
    username = data.get('username', 'unknown')
    
    if not file_id or not artifacts:
        return jsonify({'error': 'File ID and artifacts required'}), 400
    
    try:
        # Get file path
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], file_id)
        
        if not os.path.exists(filepath):
            return jsonify({'error': 'File not found'}), 404
        
        # Create output directory for this processing job
        job_id = hashlib.md5(f"{file_id}{datetime.now()}".encode()).hexdigest()[:16]
        output_dir = os.path.join(app.config['OUTPUT_FOLDER'], job_id)
        Path(output_dir).mkdir(exist_ok=True)
        
        # Log processing start
        log_activity(username, 'processing_started', {
            'file_id': file_id,
            'artifacts': artifacts,
            'job_id': job_id
        })
        
        # TODO: Call actual forensics processing
        # For now, simulate processing by creating dummy files
        results = {}
        
        for artifact in artifacts:
            # Create dummy CSV files
            csv_filename = f"{artifact.upper()}_parsed.csv"
            csv_path = os.path.join(output_dir, csv_filename)
            
            with open(csv_path, 'w') as f:
                f.write(f"# {artifact.upper()} Parsed Data\n")
                f.write("timestamp,entry,details\n")
                f.write(f"{datetime.now().isoformat()},sample,Sample data for {artifact}\n")
            
            results[f"{artifact}_csv"] = csv_filename
        
        # Create dummy binary file
        bin_filename = "extracted_data.bin"
        bin_path = os.path.join(output_dir, bin_filename)
        with open(bin_path, 'wb') as f:
            f.write(b'\x00' * 1024)  # Dummy binary data
        
        results['binary'] = bin_filename
        
        # Log processing completion
        log_activity(username, 'processing_completed', {
            'file_id': file_id,
            'job_id': job_id,
            'results': results
        })
        
        return jsonify({
            'success': True,
            'job_id': job_id,
            'results': results,
            'timestamp': datetime.now().isoformat()
        })
        
    except Exception as e:
        logger.error(f"Processing error: {e}")
        log_activity(username, 'processing_failed', {
            'file_id': file_id,
            'error': str(e)
        })
        return jsonify({'error': str(e)}), 500


@app.route('/api/download/<job_id>/<filename>', methods=['GET'])
def download_file(job_id, filename):
    """Download processed output file"""
    username = request.args.get('username', 'unknown')
    
    try:
        filepath = os.path.join(app.config['OUTPUT_FOLDER'], job_id, filename)
        
        if not os.path.exists(filepath):
            return jsonify({'error': 'File not found'}), 404
        
        log_activity(username, 'file_download', {
            'job_id': job_id,
            'filename': filename
        })
        
        return send_file(filepath, as_attachment=True)
        
    except Exception as e:
        logger.error(f"Download error: {e}")
        return jsonify({'error': str(e)}), 500


@app.route('/api/audit', methods=['GET'])
def get_audit_log():
    """Retrieve audit logs (admin only)"""
    username = request.args.get('username')
    
    # In production, verify admin token
    log_file = Path('logs/audit.json')
    
    if not log_file.exists():
        return jsonify({'logs': []})
    
    try:
        with open(log_file, 'r') as f:
            logs = json.load(f)
        
        # Filter logs by user if not admin
        # For now, return all logs
        return jsonify({'logs': logs})
        
    except Exception as e:
        logger.error(f"Audit log error: {e}")
        return jsonify({'error': str(e)}), 500


@app.route('/api/status', methods=['GET'])
def status():
    """API health check"""
    return jsonify({
        'status': 'online',
        'timestamp': datetime.now().isoformat(),
        'version': '1.0.0'
    })


@app.errorhandler(413)
def too_large(e):
    """Handle file too large error"""
    return jsonify({'error': 'File too large. Maximum size is 10GB'}), 413


@app.errorhandler(500)
def internal_error(e):
    """Handle internal server error"""
    logger.error(f"Internal error: {e}")
    return jsonify({'error': 'Internal server error'}), 500


if __name__ == '__main__':
    logger.info("Starting WinForensics API server...")
    app.run(debug=True, host='0.0.0.0', port=5000)
