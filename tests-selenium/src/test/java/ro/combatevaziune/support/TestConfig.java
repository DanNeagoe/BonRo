package ro.combatevaziune.support;

import java.io.InputStream;
import java.util.Properties;

/**
 * Citeste credentialele contului de test, in ordine:
 *   1. variabile de mediu (TEST_USER_EMAIL / TEST_USER_PASSWORD)
 *   2. fisierul test.properties din classpath (src/test/resources)
 *
 * Astfel poti rula testele fie setand variabile de mediu, fie completand o
 * singura data fisierul local test.properties (care NU se versioneaza).
 */
public final class TestConfig {

    private static final Properties PROPS = new Properties();

    static {
        try (InputStream in = TestConfig.class.getClassLoader()
                .getResourceAsStream("test.properties")) {
            if (in != null) {
                PROPS.load(in);
            }
        } catch (Exception ignored) {
            // fisierul e optional; ramanem pe variabile de mediu
        }
    }

    private TestConfig() {
    }

    public static String testUserEmail() {
        return resolve("TEST_USER_EMAIL", "test.user.email");
    }

    public static String testUserPassword() {
        return resolve("TEST_USER_PASSWORD", "test.user.password");
    }

    private static String resolve(String envKey, String propKey) {
        String fromEnv = System.getenv(envKey);
        if (fromEnv != null && !fromEnv.isBlank()) {
            return fromEnv;
        }
        String fromProps = PROPS.getProperty(propKey);
        if (fromProps != null && !fromProps.isBlank()) {
            return fromProps.trim();
        }
        return null;
    }
}
