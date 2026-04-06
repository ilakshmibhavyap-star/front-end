import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Signup() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { signup } = useAuth();
  const navigate = useNavigate();

  const handleSignup = () => {
    if (!name || !email || !password) {
      alert("Fill all fields");
      return;
    }

    const success = signup(name, email, password);

    if (success) {
      alert("Signup successful 🚀");
      navigate("/login");
    } else {
      alert("User already exists");
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <h2>Create Account</h2>

        <input
          placeholder="Full Name"
          onChange={(e) => setName(e.target.value)}
          style={styles.input}
        />

        <input
          placeholder="Email"
          onChange={(e) => setEmail(e.target.value)}
          style={styles.input}
        />

        <input
          type="password"
          placeholder="Password"
          onChange={(e) => setPassword(e.target.value)}
          style={styles.input}
        />

        <button onClick={handleSignup} style={styles.button}>
          Signup
        </button>

        <p>
          Already have an account? <Link to="/login">Login</Link>
        </p>
      </div>
    </div>
  );
}

const styles = {
  container: {
    height: "100vh",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    background: "#0A0E1A",
  },
  card: {
    background: "#111827",
    padding: 30,
    borderRadius: 12,
    color: "#fff",
    width: 300,
    boxShadow: "0 0 30px rgba(0,0,0,0.5)",
  },
  input: {
    width: "100%",
    padding: 12,
    marginBottom: 12,
    borderRadius: 6,
    border: "none",
  },
  button: {
    width: "100%",
    padding: 12,
    background: "#0096D6",
    color: "#fff",
    border: "none",
    borderRadius: 6,
    cursor: "pointer",
  },
};