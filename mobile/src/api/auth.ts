// MOCK authentication. It pretends to be the backend so the screens work today.
// When the backend is ready, replace the inside of login() and register() with
// real axios calls (POST /auth/login, POST /auth/register). The screens won't change.

export type Role = "guest" | "host" | "admin";

export type User = {
  name: string;
  email: string;
  phone: string;
  role: Role;
  password: string;
};

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Fake in-memory "database" (resets when the app reloads).
const users: User[] = [
  {
    name: "Kasun Perera",
    email: "guest@suba.lk",
    phone: "0771234567",
    role: "guest",
    password: "Demo1234",
  },
  {
    name: "Nimali Silva",
    email: "host@suba.lk",
    phone: "0711234567",
    role: "host",
    password: "Demo1234",
  },
  {
    name: "Site Admin",
    email: "admin@suba.lk",
    phone: "0701234567",
    role: "admin",
    password: "Demo1234",
  },
];

let currentUser: Omit<User, "password"> | null = null;
export const getCurrentUser = () => currentUser;
export const logout = () => {
  currentUser = null;
};

export async function login(email: string, password: string, role: Role) {
  await wait(1000);
  const found = users.find(
    (u) => u.email.toLowerCase() === email.trim().toLowerCase(),
  );
  if (!found || found.password !== password)
    throw new Error("Incorrect email or password");
  if (found.role !== role)
    throw new Error(
      `This account is not registered as a ${role}. Choose the correct role and try again.`,
    );
  const { password: _pw, ...safe } = found;
  currentUser = safe;
  return { token: "mock-token", user: safe };
}

export async function register(
  data: Omit<User, "role"> & { role: "guest" | "host" },
) {
  await wait(1000);
  if (
    users.some((u) => u.email.toLowerCase() === data.email.trim().toLowerCase())
  )
    throw new Error("An account with this email already exists");
  const newUser: User = {
    ...data,
    email: data.email.trim(),
    name: data.name.trim(),
  };
  users.push(newUser);
  const { password: _pw, ...safe } = newUser;
  currentUser = safe;
  return { token: "mock-token", user: safe };
}
