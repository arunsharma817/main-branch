import LoginForm from "./login-form";
import styles from "./login.module.css";

export const metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <main className={styles.page}>
      <section className={styles.book} aria-hidden="true">
        <h1>
          Every class,
          <br />
          every record,
          <br />
          in one place.
        </h1>
      </section>
      <section className={styles.panel}>
        <div className={styles.card}>
          <h2>Sign in to School ERP</h2>
          <p className={styles.hint}>Use the email your school gave you.</p>
          <LoginForm />
          <p className={styles.help}>Forgot your password? Ask the school office to reset it.</p>
        </div>
      </section>
    </main>
  );
}
