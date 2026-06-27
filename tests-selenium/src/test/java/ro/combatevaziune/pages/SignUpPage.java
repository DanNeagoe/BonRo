package ro.combatevaziune.pages;

import org.openqa.selenium.By;
import org.openqa.selenium.WebDriver;
import org.openqa.selenium.WebElement;
import org.openqa.selenium.support.ui.ExpectedConditions;
import org.openqa.selenium.support.ui.WebDriverWait;

import java.time.Duration;

/** Incapsuleaza pagina /inregistrare (creare cont). */
public class SignUpPage {

    private final WebDriver driver;
    private final WebDriverWait wait;
    private final String baseUrl;

    private final By emailInput          = By.cssSelector("[data-testid='signup-email']");
    private final By usernameInput       = By.cssSelector("[data-testid='signup-username']");
    private final By passwordInput       = By.cssSelector("[data-testid='signup-password']");
    private final By verifyPasswordInput = By.cssSelector("[data-testid='signup-verify-password']");
    private final By submitButton        = By.cssSelector("[data-testid='signup-submit']");
    private final By errorMessage        = By.cssSelector("[data-testid='signup-error']");
    // Linkul "Ai deja cont? Login" nu are data-testid, asa ca il tintim dupa ruta.
    private final By loginLink           = By.cssSelector("a[href='/login']");
    private final By titleHeading        = By.cssSelector(".authCard__title");
    // Indicatorii dinamici ai regulilor de parola (apar doar cand campul nu e gol).
    private final By passwordReqsBox     = By.cssSelector(".authReqs");
    private final By passwordReq         = By.cssSelector(".authReq");
    private final By passwordReqMet      = By.cssSelector(".authReq--met");

    public SignUpPage(WebDriver driver, String baseUrl) {
        this.driver = driver;
        this.baseUrl = baseUrl;
        this.wait = new WebDriverWait(driver, Duration.ofSeconds(10));
    }

    public SignUpPage open() {
        driver.get(baseUrl + "/inregistrare");
        wait.until(ExpectedConditions.visibilityOfElementLocated(emailInput));
        return this;
    }

    /** Completeaza formularul si apasa "Inscrie-te". */
    public void register(String email, String username, String password, String verifyPassword) {
        driver.findElement(emailInput).sendKeys(email);
        driver.findElement(usernameInput).sendKeys(username);
        driver.findElement(passwordInput).sendKeys(password);
        driver.findElement(verifyPasswordInput).sendKeys(verifyPassword);
        wait.until(ExpectedConditions.elementToBeClickable(submitButton)).click();
    }

    /** Asteapta si intoarce textul mesajului de eroare. */
    public String getErrorText() {
        WebElement el = wait.until(
                ExpectedConditions.visibilityOfElementLocated(errorMessage));
        return el.getText();
    }

    /** Titlul paginii (h1 din card). */
    public String getTitle() {
        return wait.until(ExpectedConditions.visibilityOfElementLocated(titleHeading)).getText();
    }

    /** True daca campul de email e vizibil (pagina s-a randat). */
    public boolean isEmailFieldVisible() {
        return wait.until(ExpectedConditions.visibilityOfElementLocated(emailInput)).isDisplayed();
    }

    /**
     * Tasteaza in campul username si asteapta ca React sa fi aplicat sanitizarea
     * (in urma careia raman doar litere). Util pt verificarea filtrarii la tastare.
     */
    public void typeUsername(String raw) {
        WebElement el = driver.findElement(usernameInput);
        el.sendKeys(raw);
        wait.until(d -> {
            String v = el.getDomProperty("value");
            return v != null && v.matches("\\p{L}*");
        });
    }

    /** Valoarea curenta a campului username (dupa sanitizarea aplicata de aplicatie). */
    public String getUsernameValue() {
        return driver.findElement(usernameInput).getDomProperty("value");
    }

    /** Tasteaza in campul parola si asteapta ca DOM-ul sa reflecte tot textul tastat. */
    public void typePassword(String password) {
        WebElement el = driver.findElement(passwordInput);
        el.sendKeys(password);
        wait.until(d -> password.equals(el.getDomProperty("value")));
    }

    /** True daca lista cu regulile de parola e randata (apare doar cand campul nu e gol). */
    public boolean arePasswordRulesVisible() {
        return !driver.findElements(passwordReqsBox).isEmpty();
    }

    /** Numarul total de reguli de parola afisate sub camp. */
    public int countPasswordRules() {
        wait.until(ExpectedConditions.visibilityOfElementLocated(passwordReqsBox));
        return driver.findElements(passwordReq).size();
    }

    /** Numarul de reguli de parola bifate (indeplinite de parola curenta). */
    public int countMetPasswordRules() {
        return driver.findElements(passwordReqMet).size();
    }

    /** Apasa linkul "Ai deja cont? Login" -> navigheaza la /login. */
    public void clickLoginLink() {
        wait.until(ExpectedConditions.elementToBeClickable(loginLink)).click();
    }

    /** Asteapta ca URL-ul sa contina fragmentul dat (dupa navigare). */
    public boolean urlContains(String fragment) {
        return wait.until(ExpectedConditions.urlContains(fragment));
    }
}
