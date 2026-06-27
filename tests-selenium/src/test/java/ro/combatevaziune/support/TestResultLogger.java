package ro.combatevaziune.support;

import org.junit.jupiter.api.extension.BeforeAllCallback;
import org.junit.jupiter.api.extension.ExtensionContext;
import org.junit.jupiter.api.extension.TestWatcher;

import java.util.Optional;
import java.util.logging.Level;
import java.util.logging.Logger;

/**
 * Extensie JUnit 5 care:
 *  - face liniste peste avertismentele zgomotoase ale Selenium (CDP version);
 *  - afiseaza in consola numele lizibil (@DisplayName) si rezultatul fiecarui test.
 *
 * Se ataseaza la o clasa de teste prin @ExtendWith(TestResultLogger.class).
 */
public class TestResultLogger implements TestWatcher, BeforeAllCallback {

    @Override
    public void beforeAll(ExtensionContext context) {
        // Selenium logheaza WARNING-uri despre versiunea CDP - le ascundem.
        Logger.getLogger("org.openqa.selenium").setLevel(Level.SEVERE);
    }

    @Override
    public void testSuccessful(ExtensionContext context) {
        System.out.println("  [TRECUT]  " + context.getDisplayName());
    }

    @Override
    public void testFailed(ExtensionContext context, Throwable cause) {
        System.out.println("  [ESUAT]   " + context.getDisplayName()
                + "  ->  " + cause.getMessage());
    }

    /** Se declanseaza cand un assumeTrue(...) esueaza (test sarit conditionat). */
    @Override
    public void testAborted(ExtensionContext context, Throwable cause) {
        System.out.println("  [SARIT]   " + context.getDisplayName()
                + "  (" + cause.getMessage() + ")");
    }

    /** Se declanseaza pentru teste dezactivate cu @Disabled. */
    @Override
    public void testDisabled(ExtensionContext context, Optional<String> reason) {
        System.out.println("  [DEZACTIVAT] " + context.getDisplayName()
                + reason.map(r -> "  (" + r + ")").orElse(""));
    }
}
