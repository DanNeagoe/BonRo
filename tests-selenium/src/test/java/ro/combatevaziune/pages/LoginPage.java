package ro.combatevaziune.pages;

import org.openqa.selenium.By;
import org.openqa.selenium.WebDriver;
import org.openqa.selenium.WebElement;
import org.openqa.selenium.support.ui.ExpectedConditions;
import org.openqa.selenium.support.ui.WebDriverWait;

import java.time.Duration;

/** Incapsuleaza pagina /login - selectorii stau aici, nu in teste. */
public class LoginPage {

    private final WebDriver driver;
    private final WebDriverWait wait;
    private final String baseUrl;

    // Selectori bazati pe atributele data-testid din Login.jsx (stabili la schimbari de CSS)
    private final By emailInput    = By.cssSelector("[data-testid='login-email']");
    private final By passwordInput = By.cssSelector("[data-testid='login-password']");
    private final By submitButton  = By.cssSelector("[data-testid='login-submit']");
    private final By errorMessage  = By.cssSelector("[data-testid='login-error']");
    private final By signUpLink    = By.cssSelector("[data-testid='login-link-signup']");
    private final By resetLink     = By.cssSelector("[data-testid='login-link-reset']");
    private final By titleHeading  = By.cssSelector(".authCard__title");

    public LoginPage(WebDriver driver, String baseUrl) {
        this.driver = driver;
        this.baseUrl = baseUrl;
        // Explicit wait - necesar pt SPA React (DOM randat asincron)
        this.wait = new WebDriverWait(driver, Duration.ofSeconds(10));
    }

    public LoginPage open() {
        driver.get(baseUrl + "/login");
        wait.until(ExpectedConditions.visibilityOfElementLocated(emailInput));
        return this;
    }

    public void login(String email, String password) {
        driver.findElement(emailInput).sendKeys(email);
        driver.findElement(passwordInput).sendKeys(password);
        wait.until(ExpectedConditions.elementToBeClickable(submitButton)).click();
    }

    /** Asteapta si intoarce textul de eroare (login gresit). */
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

    /** True daca am fost redirectionati departe de /login (login reusit). */
    public boolean isRedirectedAfterLogin() {
        return wait.until(d -> !d.getCurrentUrl().contains("/login"));
    }

    /** Apasa linkul "Creeaza cont" -> navigheaza la /inregistrare. */
    public void clickSignUpLink() {
        wait.until(ExpectedConditions.elementToBeClickable(signUpLink)).click();
    }

    /** Apasa linkul "Ai uitat parola?" -> navigheaza la /resetareParola. */
    public void clickResetLink() {
        wait.until(ExpectedConditions.elementToBeClickable(resetLink)).click();
    }

    /** Asteapta ca URL-ul sa contina fragmentul dat (dupa navigare). */
    public boolean urlContains(String fragment) {
        return wait.until(ExpectedConditions.urlContains(fragment));
    }
}
