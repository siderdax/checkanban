<template>
  <div class="relative flex min-h-svh items-center justify-center bg-default px-4">
    <LanguageSwitcher class="absolute right-4 top-4" />
    <div class="w-full max-w-sm">
      <slot />
    </div>
  </div>
</template>
