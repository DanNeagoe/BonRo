package ro.combatevaziune.pages;

import org.openqa.selenium.By;
import org.openqa.selenium.WebDriver;
import org.openqa.selenium.support.ui.ExpectedConditions;
import org.openqa.selenium.support.ui.WebDriverWait;

import java.time.Duration;

/** Incapsuleaza pagina /resetareParola (trimitere link de resetare). */
public class ResetPasswordPage {

    private final WebDriver driver;
    private final WebDriverWait wait;
    private final String baseUrl;

    private final By emailInput   = By.cssSelector("[data-testid='reset-email']");
    // Linkul "Inapoi la login" nu are data-testid, asa ca il tintim dupa ruta.
    private final By loginLink    = By.cssSelector("a[href='/login']");
    private final By titleHeading = By.cssSelector(".authCard__title");

    public ResetPasswordPage(WebDriver driver, String baseUrl) {
        this.driver = driver;
        this.baseUrl = baseUrl;
        this.wait = new WebDriverWait(driver, Duration.ofSeconds(10));
    }

    public ResetPasswordPage open() {
        driver.get(baseUrl + "/resetareParola");
        wait.until(ExpectedConditions.visibilityOfElementLocated(emailInput));
        return this;
    }

    /** Titlul paginii (h1 din card). */
    public String getTitle() {
        return wait.until(ExpectedConditions.visibilityOfElementLocated(titleHeading)).getText();
    }

    /** True daca campul de email e vizibil (pagina s-a randat). */
    public boolean isEmailFieldVisible() {
        return wait.until(ExpectedConditions.visibilityOfElementLocated(emailInput)).isDisplayed();
    }

    /** Apasa linkul "Inapoi la login" -> navigheaza la /login. */
    public void clickBackToLogin() {
        wait.until(ExpectedConditions.elementToBeClickable(loginLink)).click();
    }

    /** Asteapta ca URL-ul sa contina fragmentul dat (dupa navigare). */
    public boolean urlContains(String fragment) {
        return wait.until(ExpectedConditions.urlContains(fragment));
    }
}
