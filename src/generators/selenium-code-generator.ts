/**
 * Generate Selenium code from automation steps
 */

import type { AutomationTask, AutomationStep } from '../core/types.js';

export interface GeneratedCode {
  python: string;
  javascript: string;
  java: string;
}

export function generateSeleniumCode(task: AutomationTask, url: string): GeneratedCode {
  return {
    python: generatePythonCode(task, url),
    javascript: generateJavaScriptCode(task, url),
    java: generateJavaCode(task, url),
  };
}

function generatePythonCode(task: AutomationTask, url: string): string {
  const lines: string[] = [
    '"""',
    `Auto-generated Selenium code for: ${task.prompt}`,
    `URL: ${url}`,
    `Generated: ${new Date().toISOString()}`,
    '"""',
    '',
    'from selenium import webdriver',
    'from selenium.webdriver.common.by import By',
    'from selenium.webdriver.support.ui import WebDriverWait',
    'from selenium.webdriver.support import expected_conditions as EC',
    'from selenium.webdriver.common.action_chains import ActionChains',
    'import time',
    '',
    '',
    'def run_automation():',
    '    # Setup driver',
    '    options = webdriver.ChromeOptions()',
    '    # options.add_argument("--headless")  # Uncomment for headless mode',
    '    driver = webdriver.Chrome(options=options)',
    '    driver.set_window_size(1920, 1080)',
    '    wait = WebDriverWait(driver, 10)',
    '',
    '    try:',
    `        # Navigate to ${url}`,
    `        driver.get("${url}")`,
    '        time.sleep(2)',
    '',
  ];

  // Generate code for each step
  for (const step of task.steps) {
    lines.push(`        # Step ${step.id}: ${step.action.type}`);
    lines.push(...generatePythonAction(step));
    lines.push('');
  }

  lines.push(
    '        print("Automation completed successfully!")',
    '        time.sleep(3)  # Wait to see result',
    '',
    '    except Exception as e:',
    '        print(f"Error: {e}")',
    '        driver.save_screenshot("error.png")',
    '',
    '    finally:',
    '        driver.quit()',
    '',
    '',
    'if __name__ == "__main__":',
    '    run_automation()',
  );

  return lines.join('\n');
}

function generatePythonAction(step: AutomationStep): string[] {
  const { action } = step;
  const lines: string[] = [];

  if (action.target) {
    const [x1, y1, x2, y2] = action.target.bbox;
    const centerX = Math.round((x1 + x2) / 2);
    const centerY = Math.round((y1 + y2) / 2);

    if (action.type === 'click') {
      lines.push(`        # Click on "${action.target.label}" at (${centerX}, ${centerY})`);

      // Try multiple strategies
      if (action.target.attributes?.id) {
        lines.push(`        try:`);
        lines.push(`            element = wait.until(EC.element_to_be_clickable((By.ID, "${action.target.attributes.id}")))`);
        lines.push(`            element.click()`);
        lines.push(`        except:`);
        lines.push(`            # Fallback: click by coordinates`);
        lines.push(`            ActionChains(driver).move_by_offset(${centerX}, ${centerY}).click().perform()`);
        lines.push(`            ActionChains(driver).move_by_offset(-${centerX}, -${centerY}).perform()`);
      } else if (action.target.attributes?.name) {
        lines.push(`        try:`);
        lines.push(`            element = wait.until(EC.element_to_be_clickable((By.NAME, "${action.target.attributes.name}")))`);
        lines.push(`            element.click()`);
        lines.push(`        except:`);
        lines.push(`            ActionChains(driver).move_by_offset(${centerX}, ${centerY}).click().perform()`);
        lines.push(`            ActionChains(driver).move_by_offset(-${centerX}, -${centerY}).perform()`);
      } else {
        lines.push(`        # Click by coordinates (${centerX}, ${centerY})`);
        lines.push(`        ActionChains(driver).move_by_offset(${centerX}, ${centerY}).click().perform()`);
        lines.push(`        ActionChains(driver).move_by_offset(-${centerX}, -${centerY}).perform()`);
      }
      lines.push(`        time.sleep(1)`);

    } else if (action.type === 'type' && action.value) {
      lines.push(`        # Type "${action.value}" into "${action.target.label}"`);

      if (action.target.attributes?.id) {
        lines.push(`        element = wait.until(EC.presence_of_element_located((By.ID, "${action.target.attributes.id}")))`);
      } else if (action.target.attributes?.name) {
        lines.push(`        element = wait.until(EC.presence_of_element_located((By.NAME, "${action.target.attributes.name}")))`);
      } else if (action.target.attributes?.placeholder) {
        lines.push(`        element = wait.until(EC.presence_of_element_located((By.XPATH, "//input[@placeholder='${action.target.attributes.placeholder}']")))`);
      } else {
        lines.push(`        # Click to focus, then type`);
        lines.push(`        ActionChains(driver).move_by_offset(${centerX}, ${centerY}).click().perform()`);
        lines.push(`        ActionChains(driver).move_by_offset(-${centerX}, -${centerY}).perform()`);
        lines.push(`        element = driver.switch_to.active_element`);
      }
      lines.push(`        element.clear()`);
      lines.push(`        element.send_keys("${action.value}")`);
      lines.push(`        time.sleep(0.5)`);
    }
  }

  return lines;
}

function generateJavaScriptCode(task: AutomationTask, url: string): string {
  const lines: string[] = [
    '/**',
    ` * Auto-generated Selenium code for: ${task.prompt}`,
    ` * URL: ${url}`,
    ` * Generated: ${new Date().toISOString()}`,
    ' */',
    '',
    "const { Builder, By, until, Actions } = require('selenium-webdriver');",
    "const chrome = require('selenium-webdriver/chrome');",
    '',
    'async function runAutomation() {',
    '  // Setup driver',
    '  const options = new chrome.Options();',
    '  // options.addArguments("--headless"); // Uncomment for headless',
    '',
    '  const driver = await new Builder()',
    "    .forBrowser('chrome')",
    '    .setChromeOptions(options)',
    '    .build();',
    '',
    '  try {',
    '    await driver.manage().window().setRect({ width: 1920, height: 1080 });',
    '',
    `    // Navigate to ${url}`,
    `    await driver.get('${url}');`,
    '    await driver.sleep(2000);',
    '',
  ];

  for (const step of task.steps) {
    lines.push(`    // Step ${step.id}: ${step.action.type}`);
    lines.push(...generateJavaScriptAction(step));
    lines.push('');
  }

  lines.push(
    "    console.log('Automation completed successfully!');",
    '    await driver.sleep(3000);',
    '',
    '  } catch (error) {',
    '    console.error("Error:", error);',
    "    await driver.takeScreenshot().then(img => require('fs').writeFileSync('error.png', img, 'base64'));",
    '',
    '  } finally {',
    '    await driver.quit();',
    '  }',
    '}',
    '',
    'runAutomation();',
  );

  return lines.join('\n');
}

function generateJavaScriptAction(step: AutomationStep): string[] {
  const { action } = step;
  const lines: string[] = [];

  if (action.target) {
    const [x1, y1, x2, y2] = action.target.bbox;
    const centerX = Math.round((x1 + x2) / 2);
    const centerY = Math.round((y1 + y2) / 2);

    if (action.type === 'click') {
      lines.push(`    // Click on "${action.target.label}"`);

      if (action.target.attributes?.id) {
        lines.push(`    let element = await driver.wait(until.elementLocated(By.id('${action.target.attributes.id}')), 10000);`);
        lines.push(`    await driver.wait(until.elementIsVisible(element), 10000);`);
        lines.push(`    await element.click();`);
      } else if (action.target.attributes?.name) {
        lines.push(`    let element = await driver.wait(until.elementLocated(By.name('${action.target.attributes.name}')), 10000);`);
        lines.push(`    await element.click();`);
      } else {
        lines.push(`    // Click by coordinates (${centerX}, ${centerY})`);
        lines.push(`    {`);
        lines.push(`      const actions = driver.actions({ async: true });`);
        lines.push(`      await actions.move({ x: ${centerX}, y: ${centerY}, origin: 'viewport' }).click().perform();`);
        lines.push(`    }`);
      }
      lines.push(`    await driver.sleep(1000);`);

    } else if (action.type === 'type' && action.value) {
      lines.push(`    // Type into "${action.target.label}"`);

      if (action.target.attributes?.id) {
        lines.push(`    let input = await driver.wait(until.elementLocated(By.id('${action.target.attributes.id}')), 10000);`);
      } else if (action.target.attributes?.name) {
        lines.push(`    let input = await driver.wait(until.elementLocated(By.name('${action.target.attributes.name}')), 10000);`);
      } else {
        lines.push(`    let input = await driver.wait(until.elementLocated(By.xpath("//input[@placeholder='${action.target.attributes?.placeholder || ''}']")), 10000);`);
      }
      lines.push(`    await input.clear();`);
      lines.push(`    await input.sendKeys('${action.value}');`);
      lines.push(`    await driver.sleep(500);`);
    }
  }

  return lines;
}

function generateJavaCode(task: AutomationTask, url: string): string {
  const lines: string[] = [
    '/**',
    ` * Auto-generated Selenium code for: ${task.prompt}`,
    ` * URL: ${url}`,
    ` * Generated: ${new Date().toISOString()}`,
    ' */',
    '',
    'import org.openqa.selenium.*;',
    'import org.openqa.selenium.chrome.*;',
    'import org.openqa.selenium.interactions.Actions;',
    'import org.openqa.selenium.support.ui.*;',
    'import java.time.Duration;',
    '',
    'public class AutomationScript {',
    '    public static void main(String[] args) {',
    '        ChromeOptions options = new ChromeOptions();',
    '        // options.addArguments("--headless");',
    '',
    '        WebDriver driver = new ChromeDriver(options);',
    '        WebDriverWait wait = new WebDriverWait(driver, Duration.ofSeconds(10));',
    '',
    '        try {',
    '            driver.manage().window().setSize(new Dimension(1920, 1080));',
    '',
    `            // Navigate to ${url}`,
    `            driver.get("${url}");`,
    '            Thread.sleep(2000);',
    '',
  ];

  for (const step of task.steps) {
    lines.push(`            // Step ${step.id}: ${step.action.type}`);
    lines.push(...generateJavaAction(step));
    lines.push('');
  }

  lines.push(
    '            System.out.println("Automation completed successfully!");',
    '            Thread.sleep(3000);',
    '',
    '        } catch (Exception e) {',
    '            System.err.println("Error: " + e.getMessage());',
    '            e.printStackTrace();',
    '',
    '        } finally {',
    '            driver.quit();',
    '        }',
    '    }',
    '}',
  );

  return lines.join('\n');
}

function generateJavaAction(step: AutomationStep): string[] {
  const { action } = step;
  const lines: string[] = [];

  if (action.target) {
    const [x1, y1, x2, y2] = action.target.bbox;
    const centerX = Math.round((x1 + x2) / 2);
    const centerY = Math.round((y1 + y2) / 2);

    if (action.type === 'click') {
      lines.push(`            // Click on "${action.target.label}"`);

      if (action.target.attributes?.id) {
        lines.push(`            WebElement element = wait.until(ExpectedConditions.elementToBeClickable(By.id("${action.target.attributes.id}")));`);
        lines.push(`            element.click();`);
      } else if (action.target.attributes?.name) {
        lines.push(`            WebElement element = wait.until(ExpectedConditions.elementToBeClickable(By.name("${action.target.attributes.name}")));`);
        lines.push(`            element.click();`);
      } else {
        lines.push(`            // Click by coordinates (${centerX}, ${centerY})`);
        lines.push(`            Actions actions = new Actions(driver);`);
        lines.push(`            actions.moveByOffset(${centerX}, ${centerY}).click().perform();`);
        lines.push(`            actions.moveByOffset(-${centerX}, -${centerY}).perform();`);
      }
      lines.push(`            Thread.sleep(1000);`);

    } else if (action.type === 'type' && action.value) {
      lines.push(`            // Type into "${action.target.label}"`);

      if (action.target.attributes?.id) {
        lines.push(`            WebElement input = wait.until(ExpectedConditions.presenceOfElementLocated(By.id("${action.target.attributes.id}")));`);
      } else if (action.target.attributes?.name) {
        lines.push(`            WebElement input = wait.until(ExpectedConditions.presenceOfElementLocated(By.name("${action.target.attributes.name}")));`);
      } else {
        lines.push(`            WebElement input = wait.until(ExpectedConditions.presenceOfElementLocated(By.xpath("//input[@placeholder='${action.target.attributes?.placeholder || ''}']")));`);
      }
      lines.push(`            input.clear();`);
      lines.push(`            input.sendKeys("${action.value}");`);
      lines.push(`            Thread.sleep(500);`);
    }
  }

  return lines;
}
