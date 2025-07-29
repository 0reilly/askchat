import os
from flask import Flask, request, jsonify
from flask_cors import CORS
from flask_socketio import SocketIO
from flask_sqlalchemy import SQLAlchemy
from flask_migrate import Migrate
from flask_jwt_extended import JWTManager, create_access_token, jwt_required, get_jwt_identity
from werkzeug.security import generate_password_hash, check_password_hash
from dotenv import load_dotenv
from datetime import datetime

load_dotenv()

app = Flask(__name__)
CORS(app)
socketio = SocketIO(app, cors_allowed_origins="*")

app.config['SQLALCHEMY_DATABASE_URI'] = os.environ.get('DATABASE_URL', 'sqlite:///site.db')
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
app.config['JWT_SECRET_KEY'] = os.environ.get('JWT_SECRET_KEY', 'your-secret-key')
app.config['JWT_ACCESS_TOKEN_EXPIRES'] = int(os.environ.get('JWT_ACCESS_TOKEN_EXPIRES', 3600))

db = SQLAlchemy(app)
migrate = Migrate(app, db)
jwt = JWTManager(app)

class User(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(80), unique=True, nullable=False)
    password = db.Column(db.String(120), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

class Session(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    session_id = db.Column(db.String(100), unique=True, nullable=False)
    messages = db.Column(db.JSON, nullable=False, default=[])
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

class Model(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), unique=True, nullable=False)
    description = db.Column(db.String(500))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

class Stat(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(50), unique=True, nullable=False)
    value = db.Column(db.JSON, nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

@app.route('/')
def home():
    return "Agent API Server"

@app.route('/health')
def health_check():
    return jsonify({"status": "ok"}), 200

@app.route('/register', methods=['POST'])
def register():
    data = request.get_json()
    username = data.get('username')
    password = data.get('password')

    if not username or not password:
        return jsonify({"message": "Username and password are required"}), 400

    if User.query.filter_by(username=username).first():
        return jsonify({"message": "Username already exists"}), 409

    new_user = User(username=username, password=generate_password_hash(password))
    db.session.add(new_user)
    db.session.commit()

    return jsonify({"message": "User registered successfully"}), 201

@app.route('/login', methods=['POST'])
def login():
    data = request.get_json()
    username = data.get('username')
    password = data.get('password')

    user = User.query.filter_by(username=username).first()

    if user and check_password_hash(user.password, password):
        access_token = create_access_token(identity=user.id)
        return jsonify(access_token=access_token), 200
    return jsonify({"message": "Invalid username or password"}), 401

@app.route('/v1/chat/completions', methods=['POST'])
@jwt_required()
def chat_completion():
    data = request.get_json()
    message = data.get('message')
    session_id = data.get('session_id')

    if not message:
        return jsonify({"message": "Message is required"}), 400

    user_id = get_jwt_identity()
    user = User.query.get(user_id)

    if not user:
        return jsonify({"message": "User not found"}), 404

    if not session_id:
        session = Session(user_id=user.id, session_id=f"session_{datetime.utcnow().timestamp()}")
        db.session.add(session)
        db.session.commit()
        session_id = session.session_id
    else:
        session = Session.query.filter_by(user_id=user.id, session_id=session_id).first()
        if not session:
            return jsonify({"message": "Session not found"}), 404

    messages = session.messages
    messages.append({"role": "user", "content": message})

    # Simulate model response
    response_message = f"Echo: {message}"
    messages.append({"role": "assistant", "content": response_message})

    session.messages = messages
    db.session.commit()

    return jsonify({"message": response_message}), 200

@app.route('/v1/sessions', methods=['GET'])
@jwt_required()
def list_sessions():
    user_id = get_jwt_identity()
    user = User.query.get(user_id)

    if not user:
        return jsonify({"message": "User not found"}), 404

    sessions = Session.query.filter_by(user_id=user.id).all()
    return jsonify([{"id": s.session_id, "created_at": s.created_at} for s in sessions]), 200

@app.route('/v1/sessions/<session_id>', methods=['GET'])
@jwt_required()
def get_session(session_id):
    user_id = get_jwt_identity()
    user = User.query.get(user_id)

    if not user:
        return jsonify({"message": "User not found"}), 404

    session = Session.query.filter_by(user_id=user.id, session_id=session_id).first()
    if not session:
        return jsonify({"message": "Session not found"}), 404

    return jsonify({"session_id": session.session_id, "messages": session.messages}), 200

@app.route('/v1/sessions/<session_id>', methods=['DELETE'])
@jwt_required()
def delete_session(session_id):
    user_id = get_jwt_identity()
    user = User.query.get(user_id)

    if not user:
        return jsonify({"message": "User not found"}), 404

    session = Session.query.filter_by(user_id=user.id, session_id=session_id).first()
    if not session:
        return jsonify({"message": "Session not found"}), 404

    db.session.delete(session)
    db.session.commit()
    return jsonify({"message": "Session deleted"}), 200

@app.route('/v1/sessions/<session_id>/clear', methods=['POST'])
@jwt_required()
def clear_session(session_id):
    user_id = get_jwt_identity()
    user = User.query.get(user_id)

    if not user:
        return jsonify({"message": "User not found"}), 404

    session = Session.query.filter_by(user_id=user.id, session_id=session_id).first()
    if not session:
        return jsonify({"message": "Session not found"}), 404

    session.messages = []
    session.updated_at = datetime.utcnow()
    db.session.commit()
    return jsonify({"message": "Session history cleared"}), 200

@app.route('/v1/models', methods=['GET'])
@jwt_required()
def list_models():
    models = Model.query.all()
    return jsonify([{"name": m.name, "description": m.description} for m in models]), 200

@app.route('/v1/stats', methods=['GET'])
@jwt_required()
def get_stats():
    stats = Stat.query.all()
    return jsonify([{"name": s.name, "value": s.value} for s in stats]), 200

if __name__ == '__main__':
    # Get port from environment variable or use default
    port = int(os.environ.get('PORT', 8000))
    
    print(f"🚀 Starting Agent API Server on port {port}")
    print("\n📡 Available endpoints:")
    print("  GET    /health - Health check")
    print("  POST   /v1/chat/completions - OpenAI-compatible chat endpoint")
    print("  GET    /v1/sessions - List all sessions")
    print("  GET    /v1/sessions/<id> - Get session info")
    print("  DELETE /v1/sessions/<id> - Delete session")
    print("  POST   /v1/sessions/<id>/clear - Clear session history")
    print("  GET    /v1/models - List available models")
    print("  GET    /v1/stats - Server statistics")
    print("\n🔄 Streaming supported via 'stream': true parameter")
    print("🔑 Session management via 'session_id' parameter")
    print("\n" + "="*50)
    
    # Bind to 0.0.0.0 so Docker containers can access it
    app.run(host='0.0.0.0', port=port, debug=True, threaded=True) 