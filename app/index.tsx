import { SafeAreaView, StyleSheet } from 'react-native';
import { LandingPage } from '../components/LandingPage';
import { Colors } from '../constants/Colors';

export default function LoginScreen() {
    return (
        <SafeAreaView style={styles.container}>
            <LandingPage />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: Colors.brand.green,
    },
});

